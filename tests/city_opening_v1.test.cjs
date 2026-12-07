const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const window={};
for(const name of ['engine_foundation_v1','audio_core_v1','engine_events_save_v1','scene_action_time_v1','timed_tasks_v1','furniture_storage_v1','life_actions_v1','interaction_core_v1','character_location_core_v1','npc_core_v1','npc_catalog_v1','washroom_npc_props_v1','life_traces_v2','city_opening_v1','city_investigation_v1','city_campaign_save_v1','journal_save_v1','city_transitions_v1']){
 new Function('window',fs.readFileSync(path.join(__dirname,'../assets',name+'.js'),'utf8'))(window);
}
const c=window.DungeonCityOpeningV1,save=window.DungeonCityCampaignSaveV1;
let n=0;function ck(v,m){assert(v,m);n++;}
function act(a,id,key){const result=c.act(a,id,key);ck(result.ok,id+' / '+key+': '+(result.reason||''));return result;}
function choices(a,id){return c.inspect(a,id)?.actions.map(x=>x[0])||[];}
function batch(a,id,mode){const b=c.beginTransfer(a,id,mode);for(const x of b.plan.steps){const r=b.step(x);if(!r.ok||r.capacityBlocked)break;}return b.finish();}
const a=c.create();
ck(c.autoDressOnWake(a)&&window.DungeonLifeActionsV1.preference(a,'autoSleepLights')&&window.DungeonLifeActionsV1.preference(a,'autoWakeCurtains'),'all routines enabled by default');
a.flags.autoDressOnWake=false;
ck(save.valid(a),'fresh save');ck(a.worldMinutes===8*60,'city starts at 08:00');ck(a.travelLog[0].worldMinute===8*60,'first entry uses the same clock');
ck(c.bedBag(a).id==='travel-bag','initial bag');
act(a,'wardrobe','open');act(a,'wardrobe','dress-academy');
ck(c.academyReady(a),'academy outfit');
act(a,'chest','open');ck(!c.isOpen(a,'wardrobe'),'automatic cabinet closing');
act(a,'chest','close');act(a,'desk','read');const readTime=a.worldMinutes;
act(a,'desk','read');ck(a.worldMinutes===readTime,'repeat reading free');
act(a,'desk','notice-take');ck(!choices(a,'desk').includes('read'),'no remote desk notice');
act(a,'travel-bag','bag-pick:travel-bag');const second=c.addBag(a,{label:'備用袋'});
ck(c.carriedBags(a).length===2,'two independent bags');
a.items.push('空白筆記本','備用墨水瓶');
act(a,'travel-bag','supply-store:notebook');act(a,second,'supply-store:ink');
act(a,'bag-place-select','bag-place:'+second);
ck(c.inventoryEntries(a).find(v=>v.id===second).location==='bed','second bag projection');
ck(c.inventoryEntries(a).find(v=>v.id==='travel-bag').location==='carried-container','first bag projection');
ck(c.quickClaimPlan(a,'bed').steps.every(v=>v.id===second),'bed targets actual bag');
const before=JSON.stringify(a),prep=c.sleepVisualPreparation(a);
ck(JSON.stringify(a)===before,'visual snapshot does not mutate actor');
ck(c.sleepVisualSteps(a,prep,'store').filter(x=>x.kind==='item').length===3,'three garments animate');
const time=a.worldMinutes;act(a,'bed','sleep');ck(a.worldMinutes===time+480,'sleep advances once');
ck(c.carriedBags(a).length===0&&c.bedBag(a).id===second,'sleep preserves existing bedside bag');
ck(c.inventoryEntries(a).find(v=>v.id==='travel-bag').location==='sleep','overflow projection');
ck(c.sleepBagsPending(a).length===1&&c.sleepPending(a).length===3,'exact restore IDs');
const mem=new Map(),local={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
ck(save.write(local,a),'sleep save');const loaded=save.load(local);ck(loaded.status==='ok','reload sleep state');
const b=loaded.state;act(b,'bed','sleep-dress');
ck(c.academyReady(b)&&c.carriedBags(b).length===1&&c.bedBag(b).id===second,'restore exact belongings');
ck(c.suppliesAt(b,'travel-bag')[0].id==='notebook'&&c.suppliesAt(b,second)[0].id==='ink','bag contents preserved');
b.flags.autoDressOnWake=true;act(b,'bed','sleep');ck(c.academyReady(b)&&c.carriedBags(b).length===1,'automatic wake restore');
act(b,'door','leave');ck(b.scene==='rental-corridor'&&c.locked(b,'rental_room_door'),'auto close and lock');
ck(!c.inspect(b,second),'no remote bedside access');
const corridorSave=JSON.parse(JSON.stringify(b));ck(save.valid(corridorSave),'old corridor save remains valid');
const onCorridor=b.worldMinutes;
act(b,'stairs','downstairs');ck(b.scene==='rental-lobby'&&b.worldMinutes===onCorridor+3,'stairs lead to 1F lobby');
ck(save.write(local,b)&&save.load(local).state.scene==='rental-lobby','lobby can be saved and resumed');
ck(c.residentialEntry(b)?.id==='lobby-stair-foot'&&c.residentialEntry(b)?.facing==='counter','downstairs has fixed foot-of-stairs entrance view');
ck(c.residentialEntry(save.load(local).state)?.id==='lobby-stair-foot','arrival survives reloading a save');
ck(c.lightState(b,'lobby-lamp')===c.lightState(b,'corridor-lamps'),'older lobby saves use the day/night schedule');
if(c.lightState(b,'lobby-lamp'))act(b,'lobby-lamp','lobby-lamp-off');
const beforeLamp=b.worldMinutes;
ck(act(b,'lobby-lamp','lobby-lamp-on').minutes===0&&b.worldMinutes===beforeLamp&&c.lightState(b,'lobby-lamp'),'wall lamps are independent and instantaneous');
ck(save.write(local,b)&&c.lightState(save.load(local).state,'lobby-lamp'),'lobby lamp state survives reload');
ck(act(b,'lobby-lamp','lobby-lamp-off').ok&&!c.lightState(b,'lobby-lamp'),'can switch wall lamps off');
act(b,'street-door','exit-lobby');ck(b.scene==='rental-street'&&b.worldMinutes===onCorridor+3,'street route retains elapsed time');
ck(save.valid(JSON.parse(JSON.stringify(b))),'old street scene remains compatible');
ck(c.residentialEntry(b)?.id==='street-door-outside'&&c.residentialEntry(b)?.facing==='front','outdoor anchor faces across the street');
act(b,'return','return');ck(b.scene==='rental-lobby','street connects back via lobby');
ck(c.residentialEntry(b)?.id==='lobby-door-inside'&&c.residentialEntry(b)?.facing==='stairs','return uses doorway instead of stair anchor');
const upstairsCopy=JSON.parse(JSON.stringify(b));
act(upstairsCopy,'stairs','upstairs');
ck(c.residentialEntry(upstairsCopy)?.id==='corridor-stair-top'&&c.residentialEntry(upstairsCopy)?.facing==='window','upstairs faces hall from the stair landing');
upstairsCopy.flags.residentialEntryV1='lobby-door-inside';
ck(c.residentialEntry(upstairsCopy)===null,'entry from another scene cannot set current view');

act(b,'stairs','upstairs');act(b,'return','return');ck(b.scene==='rental-room','return route');
ck(save.valid(b),'round trip save valid');
// Preparation runs before the first door exit, regardless of what the player does afterward.
const starter=c.create(),plain=JSON.parse(JSON.stringify(starter));
ck(c.prepareDeparture(starter).ok&&c.academyReady(starter),'indoor base clothing defaults to the full academy uniform');
const starterGear=c.sleepVisualSteps(plain,starter,'departure').filter(x=>x.kind!=='wardrobe');
ck(starterGear.map(x=>x.id).join(',')==='academy_uniform,academy_trousers,academy_boots,travel-bag'&&starterGear.every(x=>x.mode==='take'),'animate uniform items and bag in order');
ck(c.departurePrep(starter).minutes===0&&act(starter,'door','leave').minutes===3,'door does not re-equip or double-charge after animated preparation');
const outing=c.create();
act(outing,'wardrobe','open');act(outing,'wardrobe-item:academy_uniform','item-equip');
const outingStart=outing.worldMinutes,outingPlan=c.departurePrep(outing);
const outingResult=act(outing,'door','leave');
ck(outing.scene==='rental-corridor'&&c.ready(outing)&&outing.equipmentV1.chest==='academy_uniform','first door exit tops up clothes without replacing equipped items');
ck(c.carriedBags(outing).length===1&&outing.reportV1.notice==='desk'&&c.locked(outing,'rental_room_door'),'takes the bedside bag but does not grab the report paper');
ck(outing.worldMinutes-outingStart===outingPlan.minutes+3&&outingResult.minutes===outingPlan.minutes+3&&save.valid(outing),'door route charges all prep time and keeps valid save');
act(outing,'washroom','enter-washroom');ck(c.carriedBags(outing).length===1&&c.ready(outing),'prepared before the washroom destination was chosen');
act(outing,'return','return');ck(act(outing,'stairs','downstairs').minutes===3,'no automatic return trip at the stairs');
act(outing,'stairs','upstairs');act(outing,'return','return');ck(c.departurePrep(outing).minutes===0&&act(outing,'door','leave').minutes===3,'repeated departure does not take another bag or re-equip clothes');
const manual=c.create();manual.flags.autoStreetPrep=false;act(manual,'door','leave');
ck(!c.act(manual,'stairs','downstairs').ok&&manual.scene==='rental-corridor'&&!c.carriedBags(manual).length,'disabled automation preserves the manual exit and clothing gate');
ck(save.write(local,manual,{replace:true})&&save.load(local).state.flags.autoStreetPrep===false,'existing opt-out persists');
const d=c.create();d.items.push('空白筆記本','備用墨水瓶','私人信件','空錢袋','備用布巾','academy_report_notice');d.reportV1.notice='carried';
ck(c.carryStatus(d).free===0,'full pockets');const x=c.quickClaimPlan(d,'bed');ck(x.count===0,'empty bag');const t=batch(d,'desk','store');ck(t.count>0,'batch store frees space');
ck(save.valid(d),'batch save valid');
const e=c.create();for(let i=2;i<=25;i++){const id=c.addBag(e);ck(c.isBagId(id),'valid generated bag ID '+id);}
ck(c.inventoryEntries(e).filter(v=>v.kind==='bag').length===25,'all bags projected');
const life=window.DungeonLifeActionsV1,f=c.create();f.worldMinutes=7*60;ck(life.snapshot(f).vitality===100,'initial vitality');window.DungeonGameTimeV1.advance(f,120,{reason:'activity'});ck(life.snapshot(f).vitality===90,'activity consumes SP');act(f,'bed','rest');ck(life.snapshot(f).vitality===94,'rest restores SP');f.flags.autoSleepLights=true;f.flags.autoWakeCurtains=true;act(f,'window','curtain-close');act(f,'bed','sleep');ck(life.snapshot(f).vitality===100&&life.snapshot(f).lastSleep===f.worldMinutes,'sleep restores SP');ck(!c.isOpen(f,'lamp')&&!c.isOpen(f,'desk-lamp'),'optional lights');ck(c.curtainState(f)==='open','daylight wake curtains');ck(save.valid(f),'life save valid');
// Departure and arrival routines apply only to actual private-room travel.
const homeActor=c.create();act(homeActor,'wardrobe','open');act(homeActor,'wardrobe','dress-academy');act(homeActor,'wardrobe','close');
const bagId=c.bedBag(homeActor).id;act(homeActor,bagId,'bag-pick:'+bagId);
act(homeActor,'window','curtain-half');homeActor.flags.furnitureOpen.chest=true;
const carryBefore=JSON.stringify(c.carriedBags(homeActor)),equipBefore=JSON.stringify(homeActor.equipmentV1),beforeLeaveTime=homeActor.worldMinutes;
act(homeActor,'door','leave');
ck(c.curtainState(homeActor)==='closed'&&!c.isOpen(homeActor,'lamp')&&!c.isOpen(homeActor,'desk-lamp'),'departure turns off lights and closes curtains');
ck(!c.isOpen(homeActor,'chest')&&c.locked(homeActor,'rental_room_door'),'departure closes storage and locks door');
ck(homeActor.worldMinutes-beforeLeaveTime===3,'departure has original travel time');
act(homeActor,'return','return');
ck(c.curtainState(homeActor)==='open'&&!c.isOpen(homeActor,'lamp'),'daytime return opens curtain without switching lights');
ck(JSON.stringify(c.carriedBags(homeActor))===carryBefore&&JSON.stringify(homeActor.equipmentV1)===equipBefore,'no automatic change of belongings');
homeActor.worldMinutes=1200;act(homeActor,'door','leave');act(homeActor,'return','return');
ck(c.isOpen(homeActor,'lamp')&&!c.isOpen(homeActor,'desk-lamp')&&c.curtainState(homeActor)==='closed','night return lights ceiling only');
for(const key of ["autoLeaveLights","autoLeaveCurtains","autoReturnCurtains","autoReturnLights"])homeActor.flags[key]=false;
act(homeActor,'window','curtain-half');act(homeActor,'door','leave');act(homeActor,'return','return');
ck(c.curtainState(homeActor)==='half'&&c.isOpen(homeActor,'lamp')&&save.valid(homeActor),'disabled home routines preserve manual state');
homeActor.flags.autoReturnLights='false';ck(!save.valid(homeActor),'home routine preference type validated');
const boundary=c.create();boundary.worldMinutes=1078;life.beforeLeave(boundary);boundary.worldMinutes=1081;life.afterReturn(boundary);ck(c.isOpen(boundary,'lamp')&&c.curtainState(boundary)==='closed','arrival uses actual arrival time');
// Flexible sleep and bed state preserve legacy defaults.
const bedActor=c.create();bedActor.flags.autoMakeBed=false;
const bedPrep=c.sleepVisualPreparation(bedActor);
ck(life.bedMade(bedPrep)&&life.bedMade(bedActor),'sleep preparation preserves made bed');
const restBed=c.create();act(restBed,'bed','rest');ck(life.bedMade(restBed),'short rest does not disturb bedding');
const wakeVisual=c.create();life.afterWake(wakeVisual,{make:false});ck(!life.bedMade(wakeVisual),'wake visual explicitly shows unmade bed even with auto make on');life.makeBed(wakeVisual);ck(life.bedMade(wakeVisual),'visual make bed restores tidy state');
const bedStart=bedActor.worldMinutes;const bedResult=c.act(bedActor,'bed','sleep',{sleepMinutes:90});
ck(bedResult.ok&&bedActor.worldMinutes===bedStart+90&&!life.bedMade(bedActor),'90 minute sleep leaves bed unmade');
ck(choices(bedActor,'bed').includes('make-bed')&&save.valid(bedActor),'unmade bed persists');
act(bedActor,'bed','make-bed');ck(life.bedMade(bedActor)&&!choices(bedActor,'bed').includes('make-bed'),'make bed once');
const beforeBad=JSON.stringify(bedActor);ck(!c.act(bedActor,'bed','sleep',{sleepMinutes:0}).ok&&JSON.stringify(bedActor)===beforeBad,'invalid duration no mutation');
bedActor.flags.autoMakeBed=true;c.act(bedActor,'bed','sleep',{sleepMinutes:120});ck(life.bedMade(bedActor),'automatic make bed');
bedActor.worldMinutes=1380;ck(life.until(bedActor,360)===420&&life.until(bedActor,1390)===null,'next day target and minimum duration');
bedActor.flags.bedMadeV1='false';ck(!save.valid(bedActor),'bed state validation');
// Sleep curtains: default-on, optional, night and daylight behavior, old saves.
const curtainActor=c.create();
ck(life.preference(curtainActor,'autoSleepCurtains'),'sleep curtains default on');
act(curtainActor,'window','curtain-half');
const curtainPrep=c.sleepVisualPreparation(curtainActor);
ck(c.curtainState(curtainPrep)==='closed'&&c.curtainState(curtainActor)==='half','sleep visual preparation closes without live mutation');
curtainActor.worldMinutes=900;act(curtainActor,'bed','sleep');
ck(c.curtainState(curtainActor)==='closed'&&curtainActor.worldMinutes===1380,'night wake leaves curtains closed, no extra time');
const curtainDay=c.create();act(curtainDay,'bed','sleep');
ck(c.curtainState(curtainDay)==='open','day wake reopens curtains');
const curtainOpt=c.create();curtainOpt.flags.autoSleepCurtains=false;curtainOpt.flags.autoWakeCurtains=false;act(curtainOpt,'window','curtain-half');act(curtainOpt,'bed','sleep');
ck(c.curtainState(curtainOpt)==='half'&&save.valid(curtainOpt),'curtain settings independent and optional');
curtainOpt.flags.autoSleepCurtains='false';ck(!save.valid(curtainOpt),'invalid preference rejected');
 // Shared life routine contracts independent of residential furniture.
const lifeApi=window.DungeonLifeActionsV1;
const order=[],guest={scene:'inn',worldMinutes:0,flags:{}};
const guestRoutine=lifeApi.createRoutine({clock:{advance:(a,m)=>{order.push('time');a.worldMinutes+=m;}},canAct:a=>a.scene==='inn',prepare:()=>{order.push('prepare');return {ok:true};},wake:()=>order.push('wake'),pending:()=>true,restore:()=>{order.push('restore');return {ok:true,count:1,message:'已穿回衣物。'};},record:()=>order.push('record')});
ck(guestRoutine.run(guest,'sleep').ok&&guest.worldMinutes===480&&order.join(',')==='prepare,time,wake,restore,record','shared sleep order');
guest.flags.autoDressOnWake=false;order.length=0;
ck(guestRoutine.run(guest,'sleep').ok&&order.join(',')==='prepare,time,wake,record','explicit opt out respected');
ck(!guestRoutine.run({...guest,scene:'street'},'sleep').ok,'adapter rejects unavailable sleep');
ck(!guestRoutine.run(guest,'unknown').ok,'unknown life action rejected');
const refused=lifeApi.createRoutine({clock:{advance:()=>{throw Error('must not advance');}},prepare:()=>({ok:false,reason:'blocked'})});
ck(!refused.run(guest,'sleep').ok,'failed preparation never advances time');
let nested;const lockedRoutine=lifeApi.createRoutine({clock:{advance:()=>{}},prepare:()=>{nested=lockedRoutine.run(guest,'sleep');return {ok:true};}});
ck(lockedRoutine.run(guest,'sleep').ok&&!nested.ok,'nested routine blocked');
const noDress=lifeApi.createRoutine({clock:{advance:()=>{throw Error('must not advance');}},restore:()=>({ok:true,count:0,message:'無衣物'})});
ck(noDress.run(guest,'dress').minutes===0,'empty restoration costs no time');
ck(lifeApi.settings.autoDressOnWake===true&&lifeApi.preference({flags:{autoDressOnWake:false}},'autoDressOnWake')===false,'shared automation setting');

// Audio policy contracts: original mix levels, independent channels, async cancellation.
const audioPolicy=window.DungeonAudioCoreV1;let hiddenAudio=false,stops=0;
const fx=audioPolicy.channel({hidden:()=>hiddenAudio,onStop:()=>stops++}),bg=audioPolicy.channel({hidden:()=>hiddenAudio,volume:.32});
const oldToken=fx.begin();ck(fx.valid(oldToken)&&fx.gain(audioPolicy.levels.ui)===.32,'original UI gain');
fx.setEnabled(false);ck(!fx.valid(oldToken)&&fx.begin()===null&&stops===1&&bg.allowed(),'mute effects without muting music');
fx.setEnabled(true);ck(!fx.valid(oldToken)&&fx.valid(fx.begin()),'stale audio request cannot resume after reenable');
hiddenAudio=true;ck(!fx.allowed()&&!bg.allowed(),'hidden page audio blocked');
fx.invalidate();hiddenAudio=false;ck(!fx.valid(oldToken)&&stops===2,'background invalidates pending requests');
bg.setVolume(.5);ck(bg.gain(1)===.5&&audioPolicy.clamp(2)===1&&audioPolicy.clamp(-1)===0,'volume normalized');
ck(window.DungeonEngineV1.diagnostics().modules.some(m=>m.id==='audio.policy'&&m.state==='ready'),'audio policy registered');
// Desk seating shares one interaction across desk, drawers and chair.
const deskActor=c.create(),deskStart=deskActor.worldMinutes;
ck(!c.seatedAtDesk(deskActor)&&choices(deskActor,'desk').includes('sit-desk'),'chair starts pushed in');
act(deskActor,'desk','sit-desk');ck(c.seatedAtDesk(deskActor)&&choices(deskActor,'desk').includes('stand-desk')&&!choices(deskActor,'desk').includes('sit-desk'),'sit and exclusive action');
ck(deskActor.worldMinutes===deskStart&&save.valid(deskActor),'seating costs no game time and saves');
act(deskActor,'desk','read');ck(c.seatedAtDesk(deskActor),'reading preserves seating');
act(deskActor,'desk-drawer','open');ck(c.seatedAtDesk(deskActor),'drawer preserves seating');
ck(c.deskContext('report-notice')&&c.deskContext('desk-lamp')&&!c.deskContext('bed'),'desk interaction boundaries');
ck(!c.act(deskActor,'desk','sit-desk').ok,'no repeated sitting');
act(deskActor,'desk','stand-desk');ck(!c.seatedAtDesk(deskActor),'standing pushes chair in');
act(deskActor,'desk','sit-desk');ck(c.leaveDesk(deskActor)&&!c.leaveDesk(deskActor),'leave desk idempotent');
act(deskActor,'desk','sit-desk');act(deskActor,'bed','rest');ck(!c.seatedAtDesk(deskActor),'bed rest releases chair');
act(deskActor,'desk','sit-desk');ck(!c.seatedAtDesk(c.sleepVisualPreparation(deskActor))&&c.seatedAtDesk(deskActor),'sleep visual prep does not mutate original chair');
act(deskActor,'bed','sleep');ck(!c.seatedAtDesk(deskActor),'sleep releases chair');
act(deskActor,'desk','sit-desk');act(deskActor,'door','leave');ck(!deskActor.flags.furnitureOpen.chair&&save.valid(deskActor),'departure releases chair');
deskActor.flags.furnitureOpen.chair=true;ck(!save.valid(deskActor),'no seated chair outside room');
// Drawer group and notice are presentation siblings; old desk transfer stays compatible.
const drawerActor=c.create();act(drawerActor,'desk','sit-desk');
const deskMenu=c.interactionView(drawerActor,'desk',{standalone:true}).actions.map(([key])=>key);
ck(deskMenu.includes('desk-drawers-view')&&deskMenu.includes('desk-notice-view')&&!deskMenu.some(k=>k.startsWith('drawer-view:')||k==='notice-take'),'desk menu groups drawers and notice');
ck(c.inspect(drawerActor,'desk-drawers').actions.length===3&&c.deskContext('desk-drawers')&&c.deskContext('desk-notice'),'three drawers and seating context');
ck(c.inspect(drawerActor,'desk-notice').actions.some(([key])=>key==='read'),'notice reading preserved');
const drawerPlan=c.quickClaimPlan(drawerActor,'desk-drawers');ck(drawerPlan.count>0&&drawerPlan.steps.every(x=>c.isDrawer(x.id))&&c.quickClaimPlan(drawerActor,'desk').count===drawerPlan.count+1,'drawer quick claim excludes notice on desktop');
const drawerClaim=batch(drawerActor,'desk-drawers');ck(drawerClaim.count>0&&drawerActor.reportV1.notice==='desk'&&c.seatedAtDesk(drawerActor),'batch drawers preserves notice and seat');
const drawerStore=batch(drawerActor,'desk-drawers','store');ck(drawerStore.count>0&&c.drawerIds.every(id=>!c.isOpen(drawerActor,id)),'drawer store closes all');
drawerActor.scene='rental-street';ck(!c.inspect(drawerActor,'desk-drawers')&&!c.inspect(drawerActor,'desk-notice')&&c.quickClaimPlan(drawerActor,'desk-drawers').count===0,'groups unavailable outside room');
// Independent manual journal, no autosave overwrite.
const journalActor=c.create(),journalStorage=new Map(),journalDisk={getItem:k=>journalStorage.get(k)??null,setItem:(k,v)=>journalStorage.set(k,v)};
const journal=window.DungeonJournalSaveV1.create({key:save.key+'_journal_v1',valid:save.valid,capacity:5});
ck(!c.inspect(journalActor,'desk-journal'),'journal only seated');
act(journalActor,'desk','sit-desk');
ck(c.interactionView(journalActor,'desk',{journalAvailable:true}).actions.some(([k])=>k==='journal-view')&&c.inspect(journalActor,'desk-journal').actions.length===2,'journal menu');
ck(!c.interactionView(journalActor,'desk').actions.some(([k])=>k==='journal-view'),'preview does not advertise unsupported persistence');
ck(journal.list(journalDisk).slots.length===5&&journal.list(journalDisk).slots.every(x=>x.empty),'empty five slots');
save.write(journalDisk,journalActor);const autoBefore=journalDisk.getItem(save.key);
const written=journal.write(journalDisk,1,journalActor);ck(written.ok&&journalDisk.getItem(save.key)===autoBefore,'manual independent of auto');
const minuteBefore=journalActor.worldMinutes;act(journalActor,'desk','read');
ck(journal.read(journalDisk,1).state.worldMinutes===minuteBefore,'snapshot detached');
ck(!journal.write(journalDisk,1,journalActor).ok,'overwrite requires confirmation');
ck(!journal.write(journalDisk,1,journalActor,{overwrite:true,expectedSavedAt:written.savedAt-1}).ok,'stale confirmation rejected');
const replaced=journal.write(journalDisk,1,journalActor,{overwrite:true,expectedSavedAt:written.savedAt});
ck(replaced.ok&&journal.read(journalDisk,1).state.worldMinutes===journalActor.worldMinutes,'explicit overwrite');
ck(!journal.read(journalDisk,1,written.savedAt).ok,'stale read rejected');
ck(journal.write(journalDisk,2,journalActor).ok&&journal.list(journalDisk).slots.filter(x=>!x.empty).length===2,'separate slots');
ck(!journal.read(journalDisk,3).ok&&!journal.write(journalDisk,6,journalActor).ok,'empty and invalid slot rejected');
ck(!journal.write({getItem:()=>null,setItem:()=>{throw Error('quota')}},1,journalActor).ok,'quota failure');
journalDisk.setItem(journal.key,'broken');ck(!journal.list(journalDisk).ok&&!journal.write(journalDisk,1,journalActor).ok&&journalDisk.getItem(journal.key)==='broken','corrupt journal protected');
// Washroom uses the common location graph, clock and hygiene rules.
const washActor=c.create();const initialClean=life.ensure(washActor).cleanliness;
window.DungeonGameTimeV1.advance(washActor,120,{reason:'activity'});ck(life.snapshot(washActor).cleanliness===initialClean-2,'cleanliness decays slowly');
act(washActor,'door','leave');ck(c.locationGraph.adjacent(washActor).some(r=>r.to==='rental-washroom-entry'&&r.allowed),'washroom entry route available');
act(washActor,'washroom','enter-washroom');ck(washActor.scene==='rental-washroom-entry'&&save.valid(washActor),'washroom entry valid');
act(washActor,'entry-slide-door','enter-washroom');ck(washActor.scene==='rental-washroom'&&save.valid(washActor),'washroom save valid');
life.ensure(washActor).cleanliness=50;const washStart=washActor.worldMinutes;act(washActor,'washbasin','wash-up');ck(washActor.worldMinutes===washStart+8&&life.snapshot(washActor).cleanliness===90,'combined wash-up and clock');
const waitToEvening=(1200-washActor.worldMinutes%1440+1440)%1440;window.DungeonGameTimeV1.advance(washActor,waitToEvening,{reason:'bath-test-evening'});
ck(c.washroomAccess(washActor).allowed,'evening bath window permits player');
act(washActor,'wash-area','wash-body');ck(life.snapshot(washActor).cleanliness===100,'bath clamps cleanliness');
ck(!c.act(washActor,'washbasin','sleep').ok,'cannot sleep in public washroom');
const washObjects=window.DungeonCityInvestigationV1.objects(c,'rental-washroom');
ck(['washroom-mirror','washroom-cabinet'].every(id=>washObjects.some(o=>o.id===id)),'washroom furniture cards');
ck(choices(washActor,'washroom-mirror').includes('mirror'),'washroom mirror action');
act(washActor,'washroom-mirror','mirror');
ck(choices(washActor,'washroom-cabinet').length===0&&!c.act(washActor,'washroom-cabinet','open').ok,'public cabinet is not player storage');
ck(!c.act(washActor,'washroom-mirror','wash-body').ok,'mirror cannot trigger bathing');
act(washActor,'return','return');ck(washActor.scene==='rental-washroom-entry'&&save.valid(washActor),'washroom exits to entry');
act(washActor,'return','return');ck(washActor.scene==='rental-corridor'&&save.valid(washActor),'entry exits to corridor');
ck(!c.act(washActor,'wash-area','wash-body').ok,'no remote washing');
// Independent service contracts: no rental-room IDs are needed by the container or flow.
const shared=window.DungeonContainerCoreV1.create({items:()=>[{id:'x'},{id:'y'}],home:(a,i)=>a.homes[i.id],carried:(a,i)=>a.pocket.includes(i.id),capacity:()=>2,accepts:()=>true});
const demo={homes:{x:'locker',y:'locker'},pocket:['y']};
ck(shared.contents(demo,'locker').length===1&&shared.space(demo,'locker').free===1,'generic container projection');
ck(shared.storable(demo,'locker')[0].id==='y','generic storable projection');
const interact=window.DungeonObjectInteractionV1,view=interact.view({actions:[['open','開'],['open','重複'],['leave','離開']]},{filter:k=>k!=='leave'});
ck(view.actions.length===1&&interact.allows(view,'open')&&!interact.allows(view,'leave'),'deduplicated authorized interactions');
const btn=window.DungeonActionButtonsV1.transferButtons({store:{count:0},take:{count:2}});
ck(btn.length===2&&btn[0].disabled&&!btn[1].disabled,'fixed shortcut visibility');
ck(window.DungeonActionButtonsV1.transferButtons({store:{count:1},take:{count:1},busy:true}).every(b=>b.disabled),'locked shortcuts');
const panel=window.DungeonActionButtonsV1.panelActions([['a','A'],['b','B'],['back','返回']],{skip:([k])=>k==='b',isExit:([k])=>k==='back'});
ck(panel.visible.length===1&&panel.exit[0]==='back','single exit policy');
let finished=0;const flow=window.DungeonActionFlowV1.transfer({plan:{steps:[],count:1},free:()=>1,execute:()=>({ok:true,moved:['x']}),onFinish:()=>finished++});
ck(flow.step({key:'take'}).ok&&flow.finish().count===1&&flow.finish().count===1&&finished===1,'idempotent transfer finalization');
ck(!flow.step({key:'take'}).ok,'closed transfer cannot repeat');
const blockedFlow=window.DungeonActionFlowV1.transfer({plan:{steps:[],count:1},free:()=>0,execute:()=>{throw Error('must not run');}});
ck(blockedFlow.step({key:'take'}).capacityBlocked&&blockedFlow.finish().blocked,'capacity protection');

// Reentrant actions and finalization must never duplicate inventory or travel logs.
let guarded,executions=0,finalizations=0;
guarded=window.DungeonActionFlowV1.transfer({plan:{steps:[],count:1},free:()=>1,execute:()=>{
 executions++;ck(!guarded.step({key:'take'}).ok,'reentrant transfer rejected');
 return {ok:true,moved:['guarded-item']};
},onFinish:()=>{finalizations++;ck(guarded.finish().count===1,'reentrant finish returns existing result');}});
ck(guarded.step({key:'take'}).ok&&executions===1,'only one transfer execution');
ck(guarded.finish().count===1&&guarded.finish().count===1&&finalizations===1,'only one finalization callback');
let failedFinishCalls=0;
const failedFinish=window.DungeonActionFlowV1.transfer({plan:{steps:[],count:1},free:()=>1,execute:()=>({ok:true,moved:['x']}),onFinish:()=>{failedFinishCalls++;throw Error('log failure');}});
failedFinish.step({key:'take'});try{failedFinish.finish();}catch{}
ck(failedFinish.finish().count===1&&failedFinishCalls===1&&!failedFinish.step({key:'take'}).ok,'failed completion cannot repeat committed transfer');
let failedExecutions=0;
const failedExec=window.DungeonActionFlowV1.transfer({plan:{steps:[],count:1},free:()=>1,execute:()=>{failedExecutions++;throw Error('execution failure');}});
try{failedExec.step({key:'take'});}catch{}
ck(!failedExec.step({key:'take'}).ok&&failedExecutions===1&&failedExec.finish().reason.length>0,'failed execution stops stale retries');

// Item catalog contracts: immutable types, unique IDs and legacy projections.
const catalog=c.itemCatalog;
ck(catalog.list().length===14,'all residential item types registered');
ck(catalog.list('clothing').length===6&&catalog.list('supply').length===5,'type filters');
ck(catalog.get('missing')===null&&catalog.project('missing')===null,'unknown type not invented');
ck(Object.isFrozen(catalog.get('travel-bag'))&&Object.isFrozen(catalog.list()),'immutable catalog');
ck(catalog.get('travel-bag').capacity===c.carryLimits.travelBag&&c.bedBag(c.create()).capacity===catalog.get('travel-bag').capacity,'bag default from catalog');
ck(catalog.project('academy_report_notice',{location:'desk'}).protected,'protected quest item projection');
ck(catalog.project('notebook',{id:'fake',name:'fake',kind:'weapon'}).id==='notebook'&&catalog.project('notebook',{kind:'weapon'}).kind==='supply','type identity cannot be overwritten');
const catalogActor=c.create(),originalCatalogState=JSON.stringify(catalogActor);
ck(c.inventoryEntries(catalogActor).every(v=>catalog.get(v.id))&&JSON.stringify(catalogActor)===originalCatalogState,'legacy inventory projection read only');
let duplicateRejected=false;try{window.DungeonItemCatalogV1.create([{id:'x',name:'X',category:'relic'},{id:'x',name:'Y',category:'supply'}]);}catch{duplicateRejected=true;}
ck(duplicateRejected,'duplicate item type rejected');
const futureCatalog=window.DungeonItemCatalogV1.create([{id:'r',name:'遺物',category:'relic'},{id:'w',name:'武器',category:'weapon'}]);
ck(futureCatalog.list('relic').length===1&&futureCatalog.list('weapon').length===1,'future categories supported without adding gameplay');
ck(window.DungeonEngineV1.diagnostics().modules.some(m=>m.id==='items.catalog'&&m.state==='ready'),'catalog registered');

// Shared equipment, access and location contracts.
const access=window.DungeonAccessCoreV1.create({keys:{k:{id:'k',name:'鑰匙'}},locks:{gate:{key:'k'}},initialLocked:()=>true});
const visitor={};ck(!access.canPass(visitor,'gate')&&!access.setLock(visitor,'gate',false),'locked route rejects missing key');
ck(access.grant(visitor,'k')&&access.canPass(visitor,'gate')&&access.setLock(visitor,'gate',false),'key grants access');
ck(access.grant(visitor,'k')&&visitor.keyringV1.length===1,'no duplicate keys');
const graph=window.DungeonLocationCoreV1.create({scenes:{a:[],b:[],c:[]},routes:[{from:'a',to:'b',id:'gate',action:'go',minutes:5},{from:'a',to:'c',id:'secret',action:'go',minutes:3,hidden:true}],known:(a,r)=>a.found?.includes(r.id),permit:(a,r)=>r.id!=='gate'||access.canPass(a,'gate')});
const traveler={scene:'a',found:[]};ck(graph.adjacent(traveler).length===1&&!graph.resolve(traveler,'gate','go').allowed,'normal route visible but locked');
traveler.found.push('secret');ck(graph.resolve(traveler,'secret','go').allowed,'discovered secret route visible');
ck(!graph.resolve({scene:'b'},'gate','go'),'wrong origin rejects travel');
const lockedResident=c.create();lockedResident.keyringV1=[];lockedResident.locksV1.rental_room_door=true;
ck(!window.DungeonCityInvestigationV1.routes(lockedResident,c).find(r=>r.id==='door').allowed,'city navigation agrees with lock');
ck(!c.act(lockedResident,'door','leave').ok,'city action rejects locked door');
const capacityActor=c.create();act(capacityActor,'wardrobe','open');act(capacityActor,'wardrobe','dress');
capacityActor.items.push('空白筆記本','備用墨水瓶','私人信件','空錢袋','備用布巾','academy_report_notice');capacityActor.reportV1.notice='carried';
const prior=JSON.stringify(capacityActor.storageV1);
ck(!c.wearCarried(capacityActor,'starter_tunic',false).ok&&JSON.stringify(capacityActor.storageV1)===prior,'full pocket rejects undress atomically');
ck(window.DungeonEngineV1.diagnostics().modules.filter(m=>['character.equipment','world.access','world.locations'].includes(m.id)).every(m=>m.state==='ready'),'new services registered and ready');
(async()=>{const order=[];const animation=window.DungeonAnimationFlowV1;
 ck(await animation.sequence([1,2],{run:async x=>order.push(x),finish:()=>order.push(3)})&&order.join(',')==='1,2,3','ordered animation and cleanup');
 let cleanup=0;try{await animation.sequence([1],{run:()=>{throw Error('test');},finish:()=>cleanup++});}catch{}
 ck(cleanup===1,'animation cleanup after exception');
 ck(await animation.sequence([1],{valid:()=>false,run:()=>{throw Error('must not run');},finish:()=>cleanup++})===false&&cleanup===2,'cancelled animation cleanup');
 const transition=window.DungeonCityTransitionsV1;let moves=0,repairs=0;
 const traveler2={scene:'room'},travel=transition.createTravel({commit:a=>{moves++;a.scene='hall';return {ok:true};}});
 const travelResult=await travel.run(traveler2,'door','leave',{cover:swap=>{swap();swap();},after:()=>{throw Error('visual failure');},repair:()=>repairs++});
 ck(travelResult.ok&&moves===1&&traveler2.scene==='hall'&&repairs===1&&!travel.busy(traveler2),'visual failure after commit preserves successful movement');
 let lateSwap;const noSwap=await travel.run(traveler2,'door','return',{cover:swap=>{lateSwap=swap;}});
 lateSwap();ck(!noSwap.ok&&moves===1,'late animation callback cannot commit cancelled movement');
 let unblock;const pendingTravel=travel.run(traveler2,'door','return',{before:()=>new Promise(r=>unblock=r)});
 ck(!(await travel.run(traveler2,'door','return')).ok,'concurrent movement blocked');
 unblock();ck((await pendingTravel).ok&&moves===2,'movement resumes once after lock');
 let validTravel=true;const cancelled=transition.createTravel({commit:()=>{throw Error('must not commit');},valid:()=>validTravel});
 ck(!(await cancelled.run(traveler2,'door','leave',{before:()=>{validTravel=false;}})).ok&&!cancelled.busy(traveler2),'stale actor cancellation releases lock');
 ck(window.DungeonEngineV1.diagnostics().modules.some(m=>m.id==='scene.transitions'&&m.state==='ready'),'transition module ready');
 console.log('City residential regression: '+n+' assertions passed');
})().catch(error=>{console.error(error);process.exitCode=1;});


// The lobby shares one schedule across both views, without advancing the clock.
const lightsActor=c.create(),lightsTime=lightsActor.worldMinutes;
assert.deepEqual(c.inspect(lightsActor,'lamp').actions,[['switch-off','熄滅吊燈']]);
assert(c.act(lightsActor,'lamp','switch-off').ok);
assert(c.act(lightsActor,'desk-lamp','desk-lamp-off').ok);
assert(c.act(lightsActor,'desk-lamp','desk-lamp-on').ok);
assert(!c.lightState(lightsActor,'lamp')&&c.lightState(lightsActor,'desk-lamp'));
assert.equal(c.inspect(lightsActor,'lobby-lamp'),null);
assert(!c.act(lightsActor,'lobby-counter-oil','counter-oil-on').ok);
assert.equal(lightsActor.worldMinutes,lightsTime);

lightsActor.scene='rental-lobby';
lightsActor.worldMinutes=1079;
assert(!c.lobbyLighting(lightsActor).wallOn);
assert(c.act(lightsActor,'lobby-lamp','lobby-lamp-on').ok);
assert.equal(lightsActor.worldMinutes,1079);
assert.equal(lightsActor.flags.lobbyWallOverrideV1.until,1080);
assert(c.lobbyLighting(lightsActor).wallManual);
assert(save.write(local,lightsActor));
assert(c.lobbyLighting(save.load(local).state).wallManual);
const vis=window.DungeonCityTransitionsV1.visualState(lightsActor);
assert.deepEqual(vis.flags.lobbyWallOverrideV1,{on:true,until:1080});
assert(!c.lobbyLighting(lightsActor,{minute:800}).wallOn); // previews do not use the saved switch
assert.equal(lightsActor.flags.lobbyWallOverrideV1.until,1080);
lightsActor.worldMinutes=1080;
assert(c.lobbyLighting(lightsActor).wallOn&&!c.lobbyLighting(lightsActor).wallManual);
assert(c.lobbyLighting(lightsActor,{minute:1080}).wallStrength<c.lobbyLighting(lightsActor,{minute:1092}).wallStrength);
assert(c.act(lightsActor,'lobby-lamp','lobby-lamp-off').ok);
assert(!c.lobbyLighting(lightsActor).wallOn&&c.lobbyLighting(lightsActor).counterOil);
lightsActor.worldMinutes=1500;
assert(!c.lobbyLighting(lightsActor).wallOn&&c.lobbyLighting(lightsActor).wallManual); // midnight does not reset manual
lightsActor.worldMinutes=1800;
assert(!c.lobbyLighting(lightsActor).wallOn&&!c.lobbyLighting(lightsActor).wallManual);
assert(c.lobbyLighting(lightsActor,{minute:359}).wallOn);
assert(c.lobbyLighting(lightsActor,{minute:1100}).wallOn&&c.lobbyLighting(lightsActor,{minute:1100}).counterOil);
assert(c.lobbyLighting(lightsActor,{minute:1320}).wallOn&&!c.lobbyLighting(lightsActor,{minute:1320}).clerkOnDuty&&!c.lobbyLighting(lightsActor,{minute:1320}).counterOil);
assert(c.lobbyLighting(lightsActor,{minute:900,brightness:.4}).counterOil&&!c.lobbyLighting(lightsActor,{minute:900,brightness:.8}).counterOil);
assert(!c.lobbyLighting(lightsActor,{minute:800,brightness:.4}).counterOil);
assert(!c.act(lightsActor,'lobby-counter-oil','counter-oil-on').ok);
assert(!c.lightState(lightsActor,'corridor-lamps',{minute:1079}));
assert(c.lightState(lightsActor,'corridor-lamps',{minute:1080}));
assert(c.lightState(lightsActor,'corridor-lamps',{minute:359}));
assert(!c.lightState(lightsActor,'corridor-lamps',{minute:360}));
assert(!c.lightState(lightsActor,'corridor-lamps',{minute:1080,preview:'off'}));
assert(!c.lightState(lightsActor,'washroom-lamps'));
assert(c.lightState(lightsActor,'washroom-lamps',{occupants:1}));
assert(c.lightState(lightsActor,'washroom-lamps',{scene:'rental-washroom-entry'}));
assert(c.lightState(lightsActor,'washroom-lamps',{scene:'rental-washroom'}));
assert(!save.valid({...lightsActor,flags:{...lightsActor.flags,lobbyWallOverrideV1:{on:true,until:1111}}}));
assert(c.lobbyLighting(lightsActor,{minute:840,brightness:.8}).backRoomOn);
assert(!c.lobbyLighting(lightsActor,{minute:852,brightness:.8}).backRoomOn);
assert(c.lobbyLighting(lightsActor,{minute:1090}).backRoomOn);
assert(!c.lobbyLighting(lightsActor,{minute:1100}).backRoomOn);
assert(!c.lobbyLighting(lightsActor,{minute:1320}).backRoomOn);
assert(c.lobbyLighting(lightsActor,{minute:1110}).counterOil&&!c.lobbyLighting(lightsActor,{minute:1110}).backRoomOn);
console.log('Lobby lighting: automatic edges, dim-weather duty, manual expiry, preview and save isolation passed.');

// The shared umbrella is a single persistent prop; only actual exterior rain can auto-borrow it.
const umbrellaWeather=window.DungeonWeatherV1;
let naturalRain=0;
window.DungeonWeatherV1={at:(_seed,_minute,location)=>{
  assert.equal(location,'rental-street');return {rain:naturalRain};
 },seedFor:()=>13,isIndoor:()=>false,exposure:()=>{}};
try{
 const person=c.create();
 act(person,'door','leave');act(person,'stairs','downstairs');
 ck(c.umbrellaStatus(person).inStand,'old and new lobby saves start with the umbrella in the stand');
 act(person,'street-door','exit-lobby');
 ck(!c.umbrellaStatus(person).carried,'dry actual weather does not borrow the umbrella');
 act(person,'return','return');
 naturalRain=.36;
 const t0=person.worldMinutes,notice=act(person,'street-door','exit-lobby');
 ck(c.umbrellaStatus(person).open&&person.worldMinutes===t0&&notice.message.includes('拿了傘'),'rain departure borrows once without extra time');
 ck(save.write(local,person,{replace:true})&&c.umbrellaStatus(save.load(local).state).carried,'borrowing survives reload');
 ck(window.DungeonCityTransitionsV1.visualState(person).flags.lobbyUmbrellaV1==='carried','carried position reaches the visual snapshot');
 naturalRain=0;
 ck(c.umbrellaStatus(person).carried&&!c.umbrellaStatus(person).open,'rain stopping closes the umbrella without teleporting it');
 const receipt=act(person,'return','return');
 ck(c.umbrellaStatus(person).inStand&&receipt.message.includes('放回傘桶'),'arriving in lobby stows it');
 person.flags.autoLobbyUmbrella=false;naturalRain=1;
 act(person,'street-door','exit-lobby');
 ck(!c.umbrellaStatus(person).carried,'automatic umbrella opt-out is respected');
 ck(!c.act(person,'umbrella-stand','umbrella-take').ok,'cannot take it offstage');
 act(person,'return','return');act(person,'umbrella-stand','umbrella-take');
 ck(!c.act(person,'umbrella-stand','umbrella-take').ok,'no duplicate borrowing');
 act(person,'street-door','exit-lobby');act(person,'return','return');
 ck(c.umbrellaStatus(person).carried,'manual choice remains carried when automation is disabled');
 act(person,'umbrella-stand','umbrella-store');
 ck(c.umbrellaStatus(person).inStand,'manual return restores stand');
}finally{window.DungeonWeatherV1=umbrellaWeather;}

// Nora's short introductory chat never gates the exit or moves the game clock.
{
 const actor=c.create();ck(!c.noraCounter(actor).available&&!c.introduceNora(actor),'no remote Nora interaction');
 act(actor,'door','leave');act(actor,'stairs','downstairs');
 ck(c.noraCounter(actor).available&&c.lobbyLighting(actor).clerkOnDuty,'opening morning clerk is present');
 const before=actor.worldMinutes,items=JSON.stringify(actor.items),report=JSON.stringify(actor.reportV1);
 ck(c.introduceNora(actor)&&c.noraCounter(actor).introduced&&!c.introduceNora(actor),'introduction recorded once');
 ck(save.valid(actor)&&actor.worldMinutes===before&&JSON.stringify(actor.items)===items&&JSON.stringify(actor.reportV1)===report,'conversation does not modify time, inventory or reporting');
 ck(c.locationGraph.resolve(actor,'street-door','exit-lobby').allowed,'conversation leaves exit available');
 actor.worldMinutes=1085;ck(c.noraCounter(actor).backRoom&&!c.noraCounter(actor).available,'back room absence');
 actor.worldMinutes=1140;ck(c.noraCounter(actor).available&&c.lobbyLighting(actor).counterOil,'regular shift still owns the oil lamp');
 actor.worldMinutes=1395;ck(!c.noraCounter(actor).available,'no overnight clerk');
 actor.worldMinutes=1440+480;ck(c.noraCounter(actor).available,'weekdays have a regular morning shift');
}

// The schedule uses the in-game week, is shared by both lobby views, and keeps wall lamps independent.
{
 const actor=c.create(),at=(day,hour,minute=0)=>(day-1)*1440+hour*60+minute;
 actor.scene='rental-lobby';
 const status=(day,hour,minute=0)=>c.noraCounter(actor,at(day,hour,minute));
 ck(!status(1,6,59).onDuty&&status(1,7).shift==='morning'&&status(1,7).weekday===0,'opening Monday retains 07:00 exception');
 ck(!status(2,7,59).onDuty&&status(2,8).available&&status(2,10,59).shift==='morning'&&!status(2,11).onDuty,'weekday morning boundaries');
 ck(status(2,14).shift==='afternoon'&&status(2,14).backRoom&&!status(2,14).available&&status(2,14,12).available,'weekday afternoon starts in back room');
 ck(status(2,18).backRoom&&status(2,18,20).available&&status(2,21,40).backRoom&&!status(2,22).onDuty,'weekday back room and closing edges');
 ck(status(6,8).available&&status(6,8).weekend&&status(6,8).weekday===5&&status(6,8).morningEnd===660&&!status(6,11).onDuty&&!status(6,14).hasAfternoon&&!status(6,18).onDuty,'Saturday has only a morning shift');
 ck(!status(7,8).hasMorning&&!status(7,8).onDuty&&!status(7,18).hasAfternoon&&status(7,18).weekday===6,'Sunday has no scheduled duty');
 ck(status(8,8).available&&!status(8,7,59).available&&status(8,8).weekday===0,'subsequent Mondays use the normal opening time');
 ck(actor.worldMinutes===480,'schedule queries do not advance game time');
 actor.worldMinutes=at(6,18);
 let light=c.lobbyLighting(actor,{brightness:.2});
 ck(light.wallOn&&!light.counterOil&&!light.backRoomOn&&!light.clerkOnDuty,'Saturday public lamps are not tied to Nora');
 actor.worldMinutes=at(7,18);
 light=c.lobbyLighting(actor,{minute:1085,brightness:.2});
 ck(light.wallOn&&!light.counterOil&&!light.backRoomOn&&!light.clerkOnDuty,'Sunday light preview keeps public lamps but no Nora activity');
 actor.noraDayPreview=true;
 ck(status(6,8).available&&status(7,8).available&&status(7,18).backRoom&&!status(6,7,59).onDuty,'both appearance fixtures can preview a full schedule without weekend restrictions');
 ck(c.lobbyLighting(actor,{minute:1085,brightness:.2}).counterOil,'Nora fixture light follows the simulated shift');
}

// Appearance is a pure function of actual calendar time, not view, forecast or save mutations.
{
 const actor=c.create();
 const original=[420,900,1300].map(c.noraLook);
 ck(original.every(x=>x===original[0])&&original[0].wardrobe==='braid-slate','Nora keeps the same look through day 1');
 ck(c.noraLook(1440+900).wardrobe==='bun-moss','Nora takes the bun and moss vest on day 2');
 ck(c.noraLook(2880+900)===original[0]&&actor.worldMinutes===8*60,'daily appearance lookup leaves the save untouched');
}

const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const window={};
for(const name of ['engine_foundation_v1','engine_events_save_v1','scene_action_time_v1','timed_tasks_v1','furniture_storage_v1','life_actions_v1','interaction_core_v1','city_opening_v1','city_campaign_save_v1']){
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
ck(save.valid(a),'fresh save');ck(a.worldMinutes===420,'start time');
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
act(b,'stairs','downstairs');ck(b.scene==='rental-street','street route');
act(b,'return','return');act(b,'return','return');ck(b.scene==='rental-room','return route');
ck(save.valid(b),'round trip save valid');
const d=c.create();d.items.push('空白筆記本','備用墨水瓶','私人信件','空錢袋','備用布巾','academy_report_notice');d.reportV1.notice='carried';
ck(c.carryStatus(d).free===0,'full pockets');const x=c.quickClaimPlan(d,'bed');ck(x.count===0,'empty bag');const t=batch(d,'desk','store');ck(t.count>0,'batch store frees space');
ck(save.valid(d),'batch save valid');
const e=c.create();for(let i=2;i<=25;i++){const id=c.addBag(e);ck(c.isBagId(id),'valid generated bag ID '+id);}
ck(c.inventoryEntries(e).filter(v=>v.kind==='bag').length===25,'all bags projected');
const life=window.DungeonLifeActionsV1,f=c.create();ck(life.snapshot(f).vitality===100,'initial vitality');window.DungeonGameTimeV1.advance(f,120,{reason:'activity'});ck(life.snapshot(f).vitality===90,'activity consumes SP');act(f,'bed','rest');ck(life.snapshot(f).vitality===94,'rest restores SP');f.flags.autoSleepLights=true;f.flags.autoWakeCurtains=true;act(f,'window','curtain-close');act(f,'bed','sleep');ck(life.snapshot(f).vitality===100&&life.snapshot(f).lastSleep===f.worldMinutes,'sleep restores SP');ck(!c.isOpen(f,'lamp')&&!c.isOpen(f,'desk-lamp'),'optional lights');ck(c.curtainState(f)==='open','daylight wake curtains');ck(save.valid(f),'life save valid');console.log('City residential regression: '+n+' assertions passed');

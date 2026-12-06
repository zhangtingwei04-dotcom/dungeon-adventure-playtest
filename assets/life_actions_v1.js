/* Shared daily-life rules. The world clock is the sole time authority. */
(function(root){'use strict';
 const defaults=Object.freeze({vitality:100,cleanliness:100,lastSleep:null});
 const settings=Object.freeze({autoSleepLights:true,autoSleepCurtains:true,autoWakeCurtains:true,autoDressOnWake:true,autoMakeBed:true,autoStreetPrep:true,autoLeaveLights:true,autoLeaveCurtains:true,autoReturnCurtains:true,autoReturnLights:true});
 const routines=Object.freeze({
  sleep:Object.freeze({minutes:480,rate:12.5,reason:'city-opening:sleep'}),
  rest:Object.freeze({minutes:15,rate:16,reason:'city-opening:rest'}),
  dress:Object.freeze({minutes:1,reason:'city-opening:sleep-dress'})
 });
 const cityScenes=new Set(['rental-room','rental-corridor','rental-street','rental-washroom']);
 const clamp=n=>Math.max(0,Math.min(100,n));
 function valid(v){return !!v&&Number.isFinite(v.vitality)&&v.vitality>=0&&v.vitality<=100&&Number.isFinite(v.cleanliness)&&v.cleanliness>=0&&v.cleanliness<=100&&(v.lastSleep===null||Number.isSafeInteger(v.lastSleep)&&v.lastSleep>=0);}
 function ensure(a){if(!valid(a.lifeV1))a.lifeV1={...defaults};return a.lifeV1;}
 function preference(a,key){return Object.hasOwn(settings,key)&&(typeof a.flags?.[key]==='boolean'?a.flags[key]:settings[key]);}
 function snapshot(a){const v=valid(a.lifeV1)?a.lifeV1:defaults;return {vitality:Math.round(v.vitality),cleanliness:Math.round(v.cleanliness),lastSleep:v.lastSleep};}
 function timeUpdate(a,e){
  if(!a.lifeV1&&!cityScenes.has(e.fromScene))return;
  const v=ensure(a),reason=e.reason;
  const rate=Object.values(routines).find(r=>r.reason===reason)?.rate??-5;
  v.vitality=clamp(v.vitality+e.minutes/60*rate);
  v.cleanliness=clamp(v.cleanliness-e.minutes/60*(reason===routines.sleep.reason?.5:1));
  if(reason===routines.sleep.reason)v.lastSleep=e.to;
 }
 const validSleepMinutes=n=>Number.isSafeInteger(n)&&n>=30&&n<=1440;
 function until(a,target){if(!Number.isSafeInteger(target)||target<0||target>=1440)return null;const diff=(target-a.worldMinutes%1440+1440)%1440||1440;return validSleepMinutes(diff)?diff:null;}
 const bedMade=a=>a.flags?.bedMadeV1!==false;
 function makeBed(a){a.flags.bedMadeV1=true;}
 // Keep the legacy save field; both routines and manual switching set the same fixture bit.
 function setFixture(a,id,on){(a.flags.furnitureOpen??={})[id]=on===true;}
 function beforeSleep(a){if(preference(a,'autoSleepCurtains')){a.flags.curtainState='closed';(a.flags.furnitureOpen??={}).window=false;}if(preference(a,'autoSleepLights')){setFixture(a,'lamp',false);setFixture(a,'desk-lamp',false);}}
 function afterWake(a,{make=preference(a,'autoMakeBed')}={}){a.flags.bedMadeV1=false;if(make)makeBed(a);const m=a.worldMinutes%1440;if(preference(a,'autoWakeCurtains')&&m>=360&&m<1080){a.flags.curtainState='open';(a.flags.furnitureOpen??={}).window=true;}}
 function beforeLeave(a){
  const furniture=a.flags.furnitureOpen??={};
  if(preference(a,'autoLeaveCurtains')){a.flags.curtainState='closed';furniture.window=false;}
  if(preference(a,'autoLeaveLights')){setFixture(a,'lamp',false);setFixture(a,'desk-lamp',false);}
 }
 function afterReturn(a){
  const m=a.worldMinutes%1440,day=m>=360&&m<1080,furniture=a.flags.furnitureOpen??={};
  if(day&&preference(a,'autoReturnCurtains')){a.flags.curtainState='open';furniture.window=true;}
  if(!day&&preference(a,'autoReturnLights'))setFixture(a,'lamp',true);
 }
 // Scene adapters own availability, clothing, bags, and furniture. The routine owns order and time.
 function createRoutine({clock,canAct=()=>true,prepare=()=>({ok:true}),wake=()=>{},pending=()=>false,restore=()=>({ok:true,count:0}),record=()=>{}}){
  const busy=new WeakSet();
  function run(a,kind,{sleepMinutes=routines.sleep.minutes}={}){
   if(!Object.hasOwn(routines,kind)||!canAct(a,kind)||busy.has(a))return {ok:false,reason:'目前無法進行此生活行動。'};
   if(kind==='sleep'&&!validSleepMinutes(sleepMinutes))return {ok:false,reason:'睡眠時間須介於30分鐘至24小時。'};
   const def=routines[kind];busy.add(a);
   try{
    let minutes=kind==='sleep'?sleepMinutes:def.minutes,message='';
    if(kind==='sleep'){
     const result=prepare(a);if(!result.ok)return result;
     clock.advance(a,minutes,{reason:def.reason,fromScene:a.scene,toScene:a.scene});
     wake(a);message=minutes===480?'睡了八個小時，醒了過來。':'睡了'+(Math.floor(minutes/60)?Math.floor(minutes/60)+'小時':'')+(minutes%60?minutes%60+'分鐘':'')+'，醒了過來。';
     if(pending(a)){
      if(preference(a,'autoDressOnWake')){const result=restore(a);message+=' '+(result.ok?result.message:result.reason);}
      else message+=' 睡前衣物及旅行袋已妥善放置，可稍後取回。';
     }
    }else if(kind==='rest'){
     clock.advance(a,minutes,{reason:def.reason,fromScene:a.scene,toScene:a.scene});
     message='在床邊休息了片刻。';
    }else{
     const result=restore(a);if(!result.ok)return result;
     minutes=result.count?def.minutes:0;message=result.message;
     if(minutes)clock.advance(a,minutes,{reason:def.reason});
    }
    if(minutes)record(a,message);return {ok:true,message,minutes};
   }finally{busy.delete(a);}
  }
  return Object.freeze({run});
 }
 // Future washroom or inn adapters can explicitly call this after a successful hygiene action.
 function clean(a,amount=100){if(!Number.isFinite(amount)||amount<0)return false;const v=ensure(a);v.cleanliness=clamp(v.cleanliness+amount);return true;}
 const hygiene=Object.freeze({'wash-up':Object.freeze({minutes:8,amount:40,message:'洗了手和臉，也刷好牙，感覺清爽多了。'}),'wash-hands':Object.freeze({minutes:3,amount:10,message:'用清水洗了手。'}),'wash-face':Object.freeze({minutes:5,amount:20,message:'洗了臉，感覺清爽一些。'}),'wash-body':Object.freeze({minutes:20,amount:100,message:'在盥洗區清潔完畢。'})});
 function performHygiene(a,key,clock){const def=hygiene[key];if(!Object.hasOwn(hygiene,key)||!clock?.advance)return {ok:false,reason:'無法進行清潔。'};clock.advance(a,def.minutes,{reason:'life:hygiene:'+key,fromScene:a.scene,toScene:a.scene});clean(a,def.amount);return {ok:true,message:def.message,minutes:def.minutes};}
 root.DungeonLifeActionsV1=Object.freeze({setFixture,hygiene,performHygiene,version:'1.7.0',defaults,settings,routines,createRoutine,valid,ensure,preference,snapshot,timeUpdate,validSleepMinutes,until,bedMade,makeBed,beforeSleep,afterWake,beforeLeave,afterReturn,clean});
 root.DungeonEngineV1.register({id:'character.life-actions',version:'1.7.0',requires:['engine.time']});
 root.DungeonEngineV1.onTime('character.life-actions',timeUpdate);
})(window);

/* Shared daily-life rules. The world clock is the sole time authority. */
(function(root){'use strict';
 const defaults=Object.freeze({vitality:100,cleanliness:100,lastSleep:null});
 const settings=Object.freeze({autoSleepLights:true,autoWakeCurtains:true});
 const cityScenes=new Set(['rental-room','rental-corridor','rental-street']);
 const clamp=n=>Math.max(0,Math.min(100,n));
 function valid(v){return !!v&&Number.isFinite(v.vitality)&&v.vitality>=0&&v.vitality<=100&&Number.isFinite(v.cleanliness)&&v.cleanliness>=0&&v.cleanliness<=100&&(v.lastSleep===null||Number.isSafeInteger(v.lastSleep)&&v.lastSleep>=0);}
 function ensure(a){if(!valid(a.lifeV1))a.lifeV1={...defaults};return a.lifeV1;}
 function preference(a,key){return Object.hasOwn(settings,key)&&(typeof a.flags?.[key]==='boolean'?a.flags[key]:settings[key]);}
 function snapshot(a){const v=valid(a.lifeV1)?a.lifeV1:defaults;return {vitality:Math.round(v.vitality),cleanliness:Math.round(v.cleanliness),lastSleep:v.lastSleep};}
 function timeUpdate(a,e){
  if(!a.lifeV1&&!cityScenes.has(e.fromScene))return;
  const v=ensure(a),reason=e.reason;
  const rate=reason==='city-opening:sleep'?12.5:reason==='city-opening:rest'?16:-5;
  v.vitality=clamp(v.vitality+e.minutes/60*rate);
  if(reason==='city-opening:sleep')v.lastSleep=e.to;
 }
 function beforeSleep(a){if(preference(a,'autoSleepLights')){(a.flags.furnitureOpen??={}).lamp=false;a.flags.furnitureOpen['desk-lamp']=false;}}
 function afterWake(a){const m=a.worldMinutes%1440;if(preference(a,'autoWakeCurtains')&&m>=360&&m<1080){a.flags.curtainState='open';(a.flags.furnitureOpen??={}).window=true;}}
 // Future washroom or inn adapters can explicitly call this after a successful hygiene action.
 function clean(a,amount=100){if(!Number.isFinite(amount)||amount<0)return false;const v=ensure(a);v.cleanliness=clamp(v.cleanliness+amount);return true;}
 root.DungeonLifeActionsV1=Object.freeze({version:'1.0.0',defaults,settings,valid,ensure,preference,snapshot,timeUpdate,beforeSleep,afterWake,clean});
 root.DungeonEngineV1.register({id:'character.life-actions',version:'1.0.0',requires:['engine.time']});
 root.DungeonEngineV1.onTime('character.life-actions',timeUpdate);
})(window);

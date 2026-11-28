/* Shared character environment V1. The sole owner of weatherExposure.
   All time-based effects use game minutes, never preview/weather animation or wall clock.
   UI, equipment and future expressions consume snapshot(); HP/SP remain untouched. */
window.DungeonCharacterEnvironmentV1=(function(){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const num=(v,f=0)=>Number.isFinite(v)?v:f;
 const gear=Object.freeze({
  starter_tunic:Object.freeze({warmth:14,waterproof:.08,windproof:.12,breathability:.78,dryRate:.85}),
  starter_trousers:Object.freeze({warmth:10,waterproof:.08,windproof:.12,breathability:.75,dryRate:.80}),
  starter_boots:Object.freeze({warmth:8,waterproof:.30,windproof:.35,breathability:.35,dryRate:.60}),
  starter_cloak:Object.freeze({warmth:22,waterproof:.42,windproof:.55,breathability:.60,dryRate:.75}),
  academy_uniform:Object.freeze({warmth:18,waterproof:.12,windproof:.22,breathability:.70,dryRate:.80}),
  academy_trousers:Object.freeze({warmth:13,waterproof:.12,windproof:.20,breathability:.70,dryRate:.76}),
  academy_boots:Object.freeze({warmth:12,waterproof:.40,windproof:.48,breathability:.30,dryRate:.52}),
  starter_gloves:Object.freeze({warmth:5,waterproof:.15,windproof:.24,breathability:.45,dryRate:.65})
 });
 const slots=['head','chest','legs','feet','outer','hands','neck'];
 function protection(equipment={},clothes=null){
  const items=slots.map(k=>{const id=equipment?.[k],g=gear[id];if(!g)return null;const wet=clamp(num(clothes?.items?.[id]?.wetness),0,100);return {...g,warmth:g.warmth*(1-wet*.004)};}).filter(Boolean);
  return {warmth:clamp(8+items.reduce((s,g)=>s+g.warmth,0),0,100),
   waterproof:clamp(1-items.reduce((s,g)=>s*(1-g.waterproof*.65),1),0,.95),
   windproof:clamp(1-items.reduce((s,g)=>s*(1-g.windproof*.65),1),0,.95),
   breathability:items.length?items.reduce((s,g)=>s+g.breathability,0)/items.length:1,
   dryRate:items.length?items.reduce((s,g)=>s+g.dryRate,0)/items.length:1};
 }
 function conditions(weather={},p=protection(),wetness=0,indoor=false){
  const ambient=indoor&&weather.indoor!==true?20:num(weather.temperature,20),wind=indoor?clamp(num(weather.draft),0,1):clamp(num(weather.wind),0,1);
  const felt=ambient-Math.max(0,18-ambient)*wind*.42*(1-p.windproof)-wetness*.065+Math.min(indoor?6:12,p.warmth*.16);
  const humidity=clamp(num(weather.humidity,55),0,100),ventilation=clamp(num(weather.ventilation,indoor?.12:1),0,1);
  const cold=Math.max(0,16-felt),heat=Math.max(0,felt-29)+(ambient>26?(1-p.breathability)*p.warmth*.055+Math.max(0,humidity-65)*.045:0);
  return {ambient,felt:Math.round(felt),cold,heat,wind,humidity,ventilation};
 }
 function step(old,weather,minutes,p,indoor=false){
  const dt=Math.max(0,num(minutes)),rain=indoor?0:clamp(num(weather.rain),0,1),snow=!indoor&&['snow','blizzard'].includes(weather.kind);
  const c=conditions(weather,p,num(old.wetness),indoor);
  const drying=(indoor?.24+c.ventilation*.34+Math.max(0,c.ambient-8)*.024:.14+c.wind*.2+Math.max(0,c.ambient-12)*.012)*p.dryRate*clamp((100-c.humidity)/45,.12,1.5);
  const wetness=clamp(num(old.wetness)+dt*(rain*.72*(1-p.waterproof)+(snow?.16*(1-p.waterproof):0)-(!rain&&!snow?drying:0)+c.heat*.012),0,100);
  const stress=c.cold*.026+c.heat*.030+wetness*.0014;
  const comfort=clamp(num(old.comfort,100)+dt*(stress>.035?-stress:indoor?.42:.22),0,100);
  return {wetness,comfort};
 }
 function advance(actor,indoor,weatherAt,event=null,controls={}){
  const now=Math.max(0,Math.floor(num(actor.worldMinutes))),old=actor.weatherExposure,clothing=window.DungeonClothingStateV1;
  const clothes=clothing?.normalize(actor,gear),positions=clothing?.locations(actor,gear)||{};
  const p=protection(actor.equipmentV1,clothes);
  const previousPositions=old?.clothingLocations||positions;
  const roomControls=old?.roomControls||window.DungeonWeatherV1?.microControls(actor,'rental-room')||{};
  const wardrobeOpen=old?.wardrobeOpen??(actor.flags?.furnitureOpen?.wardrobe===true);
  let value={wetness:clamp(num(old?.wetness),0,100),comfort:clamp(num(old?.comfort,100),0,100)};
  const previousScene=event?.fromScene||old?.scene||actor.scene;
  const previousIndoor=event?Boolean(indoor):Boolean(old?.indoor??indoor);
  const from=Number.isFinite(old?.minute)&&old.minute<=now?old.minute:event?.from??now;
  let start=Math.max(from,now-2880);
  const previous=old?.protection||p;
  while(start<now){
   const end=Math.min(now,(Math.floor(start/30)+1)*30);
   const local=weatherAt(actor.seed,start,previousScene,old?.microControls||controls);
   if(clothes){
    const room=actor.storageV1?weatherAt(actor.seed,start,'rental-room',roomControls):local;
    const before=clothing.average(clothes.items,previousPositions);
    const c=conditions(local,previous,before,previousIndoor);
    clothing.advance(clothes,previousPositions,gear,local,room,end-start,{wardrobeOpen,heat:c.heat});
    const wetness=clothing.average(clothes.items,previousPositions);
    const stress=c.cold*.026+c.heat*.030+wetness*.0014;
    value={wetness,comfort:clamp(value.comfort+(end-start)*(stress>.035?-stress:previousIndoor?.42:.22),0,100)};
   }else value=step(value,local,end-start,previous,previousIndoor);
   start=end;
  }
  if(clothes){actor.clothingV1=clothes;value.wetness=clothing.average(clothes.items,positions);}
  return actor.weatherExposure={version:4,minute:now,...value,scene:actor.scene,indoor:Boolean(indoor),protection:protection(actor.equipmentV1,clothes),microControls:{...controls},clothingLocations:positions,roomControls:window.DungeonWeatherV1?.microControls(actor,'rental-room')||{},wardrobeOpen:actor.flags?.furnitureOpen?.wardrobe===true};
 }
 // Shared reaction rules: environmental effects never replace HP, sleep or illness.
 function reactions(c,wetness,indoor){
  return Object.freeze({
   shiver:c.cold>=5,shiverLevel:c.cold>=15?2:c.cold>=5?1:0,
   breathMist:c.ambient<=3,
   sweat:c.heat>=3,sweatLevel:c.heat>=9?2:c.heat>=3?1:0,
   drips:wetness>=80,wetLevel:wetness>=80?3:wetness>=35?2:wetness>=10?1:0
  });
 }
 function snapshot(actor,weather={},indoor=false){
  const clothing=window.DungeonClothingStateV1,clothes=clothing?.normalize(actor,gear),pos=clothing?.locations(actor,gear)||{};
  const p=protection(actor.equipmentV1,clothes),old=actor.weatherExposure||{},wetness=clothes?clothing.average(clothes.items,pos):clamp(num(old.wetness),0,100),comfort=clamp(num(old.comfort,100),0,100),c=conditions(weather,p,wetness,indoor);
  const maxWet=clothes?clothing.maxWet(clothes.items,pos):wetness;
  const thermal=c.cold>=15?'極冷':c.cold>=5?'寒冷':c.heat>=9?'酷熱':c.heat>=3?'炎熱':'舒適';
  return Object.freeze({...p,...c,wetness,comfort,thermal,wetLabel:wetness>=80?'濕透':wetness>=35?'潮濕':wetness>=10?'微濕':'乾燥',effects:reactions(c,maxWet,indoor)});
 }
 function rows(view){return [['環境氣溫',view.ambient+'°C'],['環境濕度',Math.round(view.humidity)+'%'],['通風程度',view.ventilation>=.65?'良好':view.ventilation>=.28?'一般':'較弱'],['角色情境體感',view.felt+'°C · '+view.thermal],['衣物潮濕',Math.round(view.wetness)+'% · '+view.wetLabel],['冷熱舒適度',Math.round(view.comfort)+'%'],['裝備保暖',Math.round(view.warmth)+'%'],['裝備防水',Math.round(view.waterproof*100)+'%'],['裝備防風',Math.round(view.windproof*100)+'%']];}
 return Object.freeze({version:5,gear,protection,conditions,step,advance,snapshot,rows,reactions});
})();
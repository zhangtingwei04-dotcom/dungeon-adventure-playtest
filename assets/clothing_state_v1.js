/* Per-item clothing state; item ID is identity in the current unique-item inventory. */
(function(root){'use strict';
 const clamp=(n,min=0,max=100)=>Math.min(max,Math.max(min,n));
 const number=(n,f=0)=>Number.isFinite(n)?n:f;
 const materials=Object.freeze({starter_tunic:'布料',starter_trousers:'布料',starter_boots:'皮革',starter_cloak:'厚布',starter_gloves:'皮革',academy_uniform:'厚布',academy_trousers:'布料',academy_boots:'皮革'});
 function locations(actor,gear){
  const result={};
  for(const id of [...(Array.isArray(actor.equipmentV1?.owned)?actor.equipmentV1.owned:[]),...Object.values(actor.equipmentV1||{}).filter(v=>typeof v==='string')]){
   if(!Object.hasOwn(gear,id))continue;
   result[id]=actor.storageV1?.locations?.[id]??(Object.values(actor.equipmentV1||{}).includes(id)?'equipped':'carried');
  }
  return result;
 }
 const worn=pos=>typeof pos==='string'&&pos.startsWith('equipped');
 const stored=pos=>typeof pos==='string'&&pos.startsWith('container:wardrobe:');
 function normalize(actor,gear){
  const pos=locations(actor,gear),old=actor.clothingV1?.items||{},legacy=actor.weatherExposure?.wetness||0,items={};
  for(const id of Object.keys(pos)){
   const v=old[id];
   items[id]={wetness:clamp(number(v?.wetness,!actor.clothingV1&&worn(pos[id])?legacy:0)),
    cleanliness:clamp(number(v?.cleanliness,100)),durability:clamp(number(v?.durability,100))};
  }
  return {version:1,items};
 }
 function average(items,pos,field='wetness'){
  const ids=Object.keys(pos).filter(id=>worn(pos[id])&&items[id]);
  return ids.length?ids.reduce((n,id)=>n+items[id][field],0)/ids.length:0;
 }
 function maxWet(items,pos){return Math.max(0,...Object.keys(pos).filter(id=>worn(pos[id])).map(id=>items[id]?.wetness||0));}
 function advance(state,positions,gear,local,room,minutes,{wardrobeOpen=false,heat=0}={}){
  for(const [id,item] of Object.entries(state.items)){
   const pos=positions[id],g=gear[id];if(!g||!pos)continue;
   const wearing=worn(pos),inStorage=stored(pos),env=inStorage?room:local;
   if(!env)continue;
   const humidity=clamp(number(env.humidity,55)),temp=number(env.temperature,20),vent=clamp(number(env.ventilation,.12),0,1);
   const dry=(.13+vent*.22+Math.max(0,temp-8)*.019)*g.dryRate*clamp((100-humidity)/45,.12,1.5);
   const precipitation=wearing&&!env.indoor?(number(env.rain)*.72+(number(env.snow)>0?.16:0))*(1-g.waterproof):0;
   const factor=wearing?1:inStorage?(wardrobeOpen?1.45:.24):.12;
   item.wetness=clamp(item.wetness+minutes*(precipitation-(precipitation>0?0:dry*factor)+(wearing?heat*.012:0)));
   if(wearing){
    item.cleanliness=clamp(item.cleanliness-minutes*(.012+number(env.rain)*.018+Math.max(0,heat)*.003));
    item.durability=clamp(item.durability-minutes*(.0015+item.wetness*.000025));
   }
  }
  return state;
 }
 function detail(actor,id,gear){
  if(!Object.hasOwn(gear,id))return null;
  const v=normalize(actor,gear).items[id];if(!v)return null;
  const label=v.wetness>=80?'濕透':v.wetness>=35?'潮濕':v.wetness>=10?'微濕':'乾燥';
  return {...v,material:materials[id]||'未知',label};
 }
 function text(actor,id,gear){const v=detail(actor,id,gear);return v?'材質：'+v.material+'｜'+v.label+' '+Math.round(v.wetness)+'%｜清潔 '+Math.round(v.cleanliness)+'%｜耐久 '+Math.round(v.durability)+'%':'';}
 root.DungeonClothingStateV1=Object.freeze({version:1,locations,normalize,average,maxWet,advance,detail,text,materials});
})(window);

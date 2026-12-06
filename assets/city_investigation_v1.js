/* Housing investigation: state and action authority remain in the old game shell. */
(function(root){'use strict';
 const scenes=root.DungeonCityOpeningV1.locationGraph.scenes;
 function objects(city,scene){return scene==='rental-room'?city.objects:scene==='rental-corridor'?(city.floor2||[{id:'return',name:'房門'},{id:'stairs',name:'樓梯'}]):scene==='rental-washroom-entry'?[{id:'entry-slide-door',name:'雙拉門'},{id:'entry-bench',name:'置物長椅'},{id:'entry-basin',name:'洗手台'},{id:'entry-mirror',name:'鏡子'},{id:'return',name:'返回走廊'}]:scene==='rental-washroom'?[{id:'washbasin',name:'洗手台'},{id:'wash-area',name:'公共淋浴區'},{id:'washroom-mirror',name:'鏡子'},{id:'washroom-cabinet',name:'公共木櫃'},{id:'return',name:'房門'}]:scene==='rental-lobby'?[{id:'stairs',name:'樓梯'},{id:'street-door',name:'玻璃木門'},{id:'lobby-window',name:'拱窗'},{id:'lobby-sofa',name:'沙發'},{id:'lobby-lamp',name:'壁燈'},{id:'umbrella-stand',name:'傘桶'}]:scene==='rental-street'?[{id:'return',name:'住宅入口'},{id:'report-office',name:'燈火會事務所'}]:[];}
 function known(actor){const ids=Array.isArray(actor.cityInvestigated?.[actor.scene])?actor.cityInvestigated[actor.scene]:[];return actor.scene==='rental-washroom'?[...new Set(ids.map(id=>id.replace(/^(washbasin|washroom-mirror)-[123]$/,'$1')))]:ids;}
 function discover(actor,city,clock,events){const found=objects(city,actor.scene).filter(o=>!known(actor).includes(o.id));if(!found.length)return [];
  actor.cityInvestigated??={};actor.cityInvestigated[actor.scene]=[...known(actor),...found.map(o=>o.id)];
  clock.advance(actor,2,{reason:'city-investigation',fromScene:actor.scene,toScene:actor.scene});
  events.appendTravel(actor,'discovery',actor.scene==='rental-room'?'打量了一下房間。':actor.scene==='rental-corridor'?'留意了各扇房門及下樓的樓梯。':actor.scene==='rental-lobby'?'看了看大廳的樓梯、玻璃木門和拱窗。':actor.scene==='rental-washroom-entry'?'留意了前室的長椅、洗手台與雙拉門。':actor.scene==='rental-washroom'?'留意了洗手盆、鏡子、公共木櫃與遮簾後的盥洗區。':'留意了附近的街道與事務所。','');return found;
 }
 function routes(actor,city){return city.locationGraph.adjacent(actor);}
 function visible(actor,city){return objects(city,actor.scene).filter(o=>known(actor).includes(o.id));}
 root.DungeonCityInvestigationV1=Object.freeze({scenes,objects,known,discover,visible,routes});
})(window);

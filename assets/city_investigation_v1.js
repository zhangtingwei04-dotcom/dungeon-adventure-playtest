/* Housing investigation: state and action authority remain in the old game shell. */
(function(root){'use strict';
 const scenes=Object.freeze({'rental-room':['城鎮出租屋','住宅區・二樓私人房間'],'rental-corridor':['二樓公共走廊','住宅區・二樓住宿區'],'rental-street':['城鎮街道','住宅區・街道']});
 function objects(city,scene){return scene==='rental-room'?city.objects:scene==='rental-corridor'?(city.floor2||[{id:'return',name:'房門'},{id:'stairs',name:'樓梯'}]):scene==='rental-street'?[{id:'return',name:'住宅入口'},{id:'report-office',name:'燈火會事務所'}]:[];}
 function known(actor){return Array.isArray(actor.cityInvestigated?.[actor.scene])?actor.cityInvestigated[actor.scene]:[];}
 function discover(actor,city,clock,events){const found=objects(city,actor.scene).filter(o=>!known(actor).includes(o.id));if(!found.length)return [];
  actor.cityInvestigated??={};actor.cityInvestigated[actor.scene]=[...known(actor),...found.map(o=>o.id)];
  clock.advance(actor,2,{reason:'city-investigation',fromScene:actor.scene,toScene:actor.scene});
  events.appendTravel(actor,'discovery',actor.scene==='rental-room'?'打量了一下房間。':actor.scene==='rental-corridor'?'留意了各扇房門及下樓的樓梯。':'留意了附近的街道與事務所。','');return found;
 }
 const routeDefs=Object.freeze([
 {from:'rental-room',to:'rental-corridor',id:'door',action:'leave',minutes:3},
 {from:'rental-corridor',to:'rental-room',id:'return',action:'return',minutes:3},
 {from:'rental-corridor',to:'rental-street',id:'stairs',action:'downstairs',minutes:3},
 {from:'rental-street',to:'rental-corridor',id:'return',action:'return',minutes:3}
 ].map(Object.freeze));
 function routes(actor,city){return root.DungeonRouteVisibilityV1.adjacent(routeDefs,actor.scene,r=>known(actor).includes(r.id)).map(r=>({...r,allowed:r.action!=='downstairs'||city.ready(actor)}));}
 function visible(actor,city){return objects(city,actor.scene).filter(o=>known(actor).includes(o.id));}
 root.DungeonCityInvestigationV1=Object.freeze({scenes,objects,known,discover,visible,routes});
})(window);

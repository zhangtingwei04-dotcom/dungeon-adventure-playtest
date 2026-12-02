/* 破損馬車單隻戰鬥：純繪製分層。草低於怪物、馬車高於怪物。
 * Other objects retain the original Y/Z scene ordering. No save or combat changes.
 */
(function(root){'use strict';
 function vegetation(o){return /^forest4_(?:grass(?:_|$)|bush(?:_|$)|fern(?:_|$))/.test(o?.assetId||'');}
 function wagon(o){return o?.assetId==='forest4_wagon';}
 function partition(objects){
  const sorted=objects.slice().sort((a,b)=>a.y-b.y||(a.z||0)-(b.z||0)||a.id.localeCompare(b.id));
  return Object.freeze({
   grass: Object.freeze(sorted.filter(vegetation)),
   scene: Object.freeze(sorted.filter(o=>!vegetation(o)&&!wagon(o))),
   wagon: Object.freeze(sorted.filter(wagon))
  });
 }
 function split(layers,feetY,{yScale=2.7}={}){
  const behind=layers.scene.filter(o=>o.y*yScale<feetY);
  const ahead=layers.scene.filter(o=>o.y*yScale>=feetY);
  return {under:[...layers.grass,...behind],over:[...ahead,...layers.wagon]};
 }
 root.DungeonBattleSceneLayersV1=Object.freeze({vegetation,wagon,partition,split});
})(typeof window==='undefined'?globalThis:window);

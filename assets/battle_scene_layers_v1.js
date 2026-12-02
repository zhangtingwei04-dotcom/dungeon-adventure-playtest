/* Wreck encounter depth: bottom-center ground anchor, not sprite height or asset type.
 * Keep original art, calibration, weather, and combat data. Same rule for canvas and DOM.
 */
(function(root){'use strict';
 function vegetation(o){return /^forest4_(?:grass(?:_|$)|bush(?:_|$)|fern(?:_|$))/.test(o?.assetId||'');}
 function wagon(o){return o?.assetId==='forest4_wagon';}
 function depth(y){return Math.round(Number(y)*1000);}
 function compare(a,b){return depth(a.y)-depth(b.y)||(a.z||0)-(b.z||0)||String(a.id).localeCompare(String(b.id));}
 function partition(objects){
  const sorted=objects.slice().sort(compare);
  return Object.freeze({grass:Object.freeze(sorted.filter(vegetation)),scene:Object.freeze(sorted.filter(o=>!vegetation(o)&&!wagon(o))),wagon:Object.freeze(sorted.filter(wagon)),ordered:Object.freeze(sorted)});
 }
 function split(layers,feetY,{yScale=2.7}={}){
  const sorted=layers.ordered||[...layers.grass,...layers.scene,...layers.wagon].sort(compare);
  const ground=depth(feetY/yScale);
  return {under:sorted.filter(o=>depth(o.y)<ground),over:sorted.filter(o=>depth(o.y)>=ground)};
 }
 function setRank(node,rank){const value=String(rank);if(node.style.zIndex!==value)node.style.zIndex=value;}
 function sortDom(layer,actor,feetPercent){
  if(!layer?.classList?.contains('forest-v4-layer')||!actor||actor.parentElement!==layer||!Number.isFinite(feetPercent))return false;
  const props=Array.from(layer.children).filter(n=>n.classList.contains('forest-v4-object'));
  const entries=props.map(n=>{
   if(n.dataset.wreckBaseZ===undefined)n.dataset.wreckBaseZ=n.style.zIndex;
   const y=parseFloat(n.style.top);
   return {node:n,id:n.dataset.objectId||'',y:Number.isFinite(y)?y:0,z:Number(n.dataset.wreckBaseZ)||0};
  });
  entries.push({node:actor,id:'wreck-monster',y:feetPercent,z:-100000});
  entries.sort(compare).forEach((e,i)=>setRank(e.node,i+1));
  return true;
 }
 function resetDom(layer){
  if(!layer)return;
  for(const n of Array.from(layer.children))if(n.dataset.wreckBaseZ!==undefined){n.style.zIndex=n.dataset.wreckBaseZ;delete n.dataset.wreckBaseZ;}
 }
 root.DungeonBattleSceneLayersV1=Object.freeze({vegetation,wagon,partition,split,sortDom,resetDom});
})(typeof window==='undefined'?globalThis:window);

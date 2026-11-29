/* Housing animation orchestration. Visual snapshots never mutate the live actor. */
(function(root){'use strict';
 const timing=Object.freeze({door:620,settle:80});
 function visualState(actor,observe=false,options={}){
  const flags=actor.flags||{};
  return {scene:actor.scene,seed:actor.seed,worldMinutes:actor.worldMinutes,
   flags:{furnitureOpen:{...flags.furnitureOpen},curtainState:flags.curtainState},
   storageV1:{locations:{...actor.storageV1?.locations}},observe:!!observe,
   curtainAnimating:!!options.curtainAnimating,sound:!!options.sound,
   preview:options.preview?{...options.preview}:null};
 }
 function create({core,wait,show,commit,valid=()=>true}){
  let busy=false;
  const snapshot=(actor,door,leaving=false)=>{const next=JSON.parse(JSON.stringify(actor));next.flags.furnitureOpen.door=door;if(leaving)next.flags.furnitureOpen.wardrobe=false;return next;};
  async function door(actor,id,key){
   if(busy||!core.inspect(actor,id)?.actions.some(x=>x[0]===key))return {ok:false,reason:'目前無法移動。'};
   busy=true;
   const exit=actor.scene==='rental-room'&&key==='leave',enter=actor.scene==='rental-corridor'&&key==='return';
   try{
    if(exit){try{if(!core.isOpen(actor,'door')){show(snapshot(actor,true,true),core.isOpen(actor,'wardrobe')?'關上衣櫃，打開房門……':'打開房門……');await wait(timing.door+20);}if(!valid(actor))return {ok:false,reason:'移動已取消。'};
     show(snapshot(actor,true,true),'走出房間……');await wait(timing.settle);show(snapshot(actor,false,true),'隨手關上房門……');await wait(timing.door+20);}catch(error){console.warn('Door visual fallback',error);}}
    if(!valid(actor))return {ok:false,reason:'移動已取消。'};
    const result=commit(actor,id,key);
    if(result.ok&&enter){try{show(snapshot(actor,true),'走進房間……');await wait(timing.door+timing.settle);show(snapshot(actor,false),'隨手關上房門……');await wait(timing.door+20);}catch(error){console.warn('Door visual fallback',error);}}
    return result;
   }finally{busy=false;}
  }
  return Object.freeze({door,busy:()=>busy});
 }
 root.DungeonCityTransitionsV1=Object.freeze({create,timing,visualState});
})(window);

/* Housing animation orchestration. Visual snapshots never mutate the live actor. */
(function(root){'use strict';
 const timing=Object.freeze({door:620,settle:80,fade:420});
 const sceneFades=new WeakMap();
 const passageTiming=Object.freeze({pause:220,approach:340,reveal:460,settle:180});
 function fadeScene(stage){
  if(!stage?.animate||root.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  sceneFades.get(stage)?.remove();
  const layer=stage.ownerDocument.createElement('div');
  layer.setAttribute('aria-hidden','true');
  Object.assign(layer.style,{position:'absolute',inset:'0',zIndex:'5',pointerEvents:'none',background:'#101814'});
  sceneFades.set(stage,layer);
  stage.append(layer);
  const motion=layer.animate([{opacity:.78},{opacity:0}],{duration:timing.fade,easing:'ease-out'});
  motion.finished.then(()=>layer.remove(),()=>layer.remove());
 }
 // Cover the old view before changing scenes; uncover the new view afterwards.
 async function passage(stage,surface,origin,swap){
  if(!stage?.animate||root.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return swap();
  sceneFades.get(stage)?.remove();
  const cover=stage.ownerDocument.createElement('div');
  cover.setAttribute('aria-hidden','true');
  Object.assign(cover.style,{position:'absolute',inset:'0',zIndex:'110',pointerEvents:'none',background:'#101814',opacity:'0'});
  stage.append(cover);
  let motion=null,coverMotion=null;
  try{
   const focus=origin||'50% 55%';
   if(surface?.animate)motion=surface.animate([{transform:'scale(1)',transformOrigin:focus},{transform:'scale(1.065)',transformOrigin:focus}],{duration:passageTiming.approach,easing:'ease-in',fill:'forwards'});
   coverMotion=cover.animate([{opacity:0,offset:0},{opacity:.20,offset:.36},{opacity:1,offset:1}],{duration:passageTiming.approach,easing:'ease-in',fill:'forwards'});
   await coverMotion.finished.catch(()=>{});
   cover.style.opacity='1';coverMotion.cancel();motion?.cancel();
   const result=swap();
   coverMotion=cover.animate([{opacity:1},{opacity:0}],{duration:passageTiming.reveal,easing:'ease-out',fill:'forwards'});
   await coverMotion.finished.catch(()=>{});
   return result;
  }finally{motion?.cancel();coverMotion?.cancel();cover.remove();}
 }
 function sceneFadeAllowed(before,after){
  if(!before||before===after)return false;
  return [['rental-room','rental-corridor'],['rental-corridor','rental-street'],
   ['rental-room','window-view'],['破損的馬車','林間小徑']]
   .some(([a,b])=>(before===a&&after===b)||(before===b&&after===a));
 }
 function watchForestScene(){
  const label=root.document?.getElementById('place'),stage=root.document?.getElementById('sceneStage');
  if(!label||!stage||!root.MutationObserver)return;
  let before=label.textContent.trim();
  new root.MutationObserver(()=>{
   const after=label.textContent.trim();
   if(sceneFadeAllowed(before,after))fadeScene(stage);
   before=after;
  }).observe(label,{childList:true,characterData:true,subtree:true});
 }
 watchForestScene();
 function visualState(actor,observe=false,options={}){
  const flags=actor.flags||{};
  return {scene:actor.scene,seed:actor.seed,worldMinutes:actor.worldMinutes,
   flags:{furnitureOpen:{...flags.furnitureOpen},curtainState:flags.curtainState,extraBagsV1:JSON.parse(JSON.stringify(flags.extraBagsV1||{})),sleepBagOverflowV1:!!flags.sleepBagOverflowV1,sleepBagsV1:[...(flags.sleepBagsV1||[])]},
   storageV1:{locations:{...actor.storageV1?.locations}},items:Array.isArray(actor.items)?actor.items.filter(v=>typeof v==='string'):[],observe:!!observe,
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
     show(snapshot(actor,true,true),'走出房間……');await wait(timing.settle);}catch(error){console.warn('Door visual fallback',error);}}
    if(!valid(actor))return {ok:false,reason:'移動已取消。'};
    const result=commit(actor,id,key);
    if(result.ok&&exit){try{show(actor,'隨手關上房門……');await wait(timing.fade);}catch(error){console.warn('Door visual fallback',error);}}
    if(result.ok&&enter){try{show(snapshot(actor,true),'走進房間……');await wait(timing.door+timing.settle);show(snapshot(actor,false),'隨手關上房門……');await wait(timing.door+20);}catch(error){console.warn('Door visual fallback',error);}}
    return result;
   }finally{busy=false;}
  }
  return Object.freeze({door,busy:()=>busy});
 }
 root.DungeonCityTransitionsV1=Object.freeze({create,timing,passageTiming,passage,visualState,fadeScene,sceneFadeAllowed});
})(window);

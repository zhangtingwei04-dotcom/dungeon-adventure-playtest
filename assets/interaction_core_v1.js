/* Shared interaction services: domain rules remain in their scene adapters. */
(function(root){'use strict';
 const freeze=Object.freeze;
 // Container projections are read-only; callers own item identity and persistence.
 function createContainers({items,home,carried,capacity,accepts}){
  const contents=(actor,id)=>items(actor).filter(item=>home(actor,item)===id&&!carried(actor,item));
  const storable=(actor,id)=>items(actor).filter(item=>carried(actor,item)&&accepts(actor,id,item));
  const space=(actor,id)=>{const limit=capacity(actor,id),used=contents(actor,id).length;return {used,limit,free:Math.max(0,limit-used)};};
  return freeze({contents,storable,space});
 }
 root.DungeonContainerCoreV1=freeze({version:'1.0.0',create:createContainers});
 function allows(view,key){return !!view?.actions?.some(([id])=>id===key);}
 function returnAction(id,key,{isDrawer=()=>false}={}){
  return ['bag-back','notice-back','storage-back','report-back'].includes(key)||(key==='storage-list'&&id!=='wardrobe')||(key==='close'&&(isDrawer(id)||id==='wardrobe'||id==='chest'));
 }
 function view(raw,{filter=()=>true,exitLabel=null}={}){
  if(!raw)return null;const seen=new Set(),actions=raw.actions.filter(([id])=>{if(seen.has(id)||!filter(id))return false;seen.add(id);return true;});
  return {...raw,actions,exitLabel:typeof exitLabel==='function'?exitLabel(actions):exitLabel};
 }
 root.DungeonObjectInteractionV1=freeze({version:'1.0.0',allows,view,returnAction});
 function transfer({plan,mode='take',execute,free,onFinish}){
  const storing=mode==='store',verb=storing?'存放':'領取',moved=[];let done=false,reason='',blocked=false;
  function step(x){
   if(done||reason)return {ok:false,reason:reason||'操作已結束。'};
   if(!storing&&x.key!=='close'&&!free()){blocked=true;reason='口袋空間不足，物品留在原處。';return {ok:false,capacityBlocked:true,reason};}
   const r=execute(x);if(r.ok&&r.moved)moved.push(...r.moved);
   if(!r.ok||r.capacityBlocked){blocked=!!r.capacityBlocked;reason=r.reason||r.message||'無法繼續轉移。';}
   return r;
  }
  function finish(interrupted=''){
   if(!done){if(interrupted&&!reason)reason=interrupted;if(moved.length)onFinish?.([...moved]);done=true;}
   return {count:moved.length,moved:[...moved],blocked,reason,message:'已'+verb+' '+moved.length+' 件物品。'+(reason?' '+reason:'')};
  }
  return {plan,step,finish};
 }
 root.DungeonActionFlowV1=freeze({version:'1.0.0',transfer});
 async function sequence(steps,{run,valid=()=>true,finish=()=>{}}){
  try{for(const step of steps){if(!valid())return false;await run(step);}return true;}finally{await finish();}
 }
 root.DungeonAnimationFlowV1=freeze({version:'1.0.0',sequence});
 function transferButtons({store,take,busy=false}){
  return [['store','一鍵存放',store],['take','一鍵領取',take]].map(([mode,label,plan])=>({mode,label,count:plan.count,disabled:busy||!plan.count}));
 }
 function panelActions(actions,{skip=()=>false,isExit=()=>false}={}){
  const visible=[];let exit=null;for(const action of actions){if(skip(action))continue;if(isExit(action)){exit=action;continue;}visible.push(action);}
  return {visible,exit};
 }
 root.DungeonActionButtonsV1=freeze({version:'1.0.0',transferButtons,panelActions});
 for(const id of ['items.containers','scene.object-interaction','scene.action-flow','scene.animation-flow','ui.action-buttons'])root.DungeonEngineV1.register({id,version:'1.0.0',requires:['engine.registry']});
})(window);

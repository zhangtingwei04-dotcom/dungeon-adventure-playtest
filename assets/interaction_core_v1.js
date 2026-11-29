/* Shared interaction services: domain rules remain in their scene adapters. */
(function(root){'use strict';
 const freeze=Object.freeze;
 // A read-only catalog of item types. Actor state and instance IDs remain in scene adapters.
 const categories=freeze(['clothing','supply','bag','quest','key','material','consumable','weapon','relic']);
 function createCatalog(definitions){
  const index=new Map();
  for(const source of definitions){
   if(!source||typeof source.id!=='string'||!source.id.trim()||typeof source.name!=='string'||!source.name.trim()||!categories.includes(source.category)||index.has(source.id))throw Error('Invalid or duplicate item definition: '+source?.id);
   if(source.category==='bag'&&(!Number.isSafeInteger(source.capacity)||source.capacity<1))throw Error('Invalid bag capacity: '+source.id);
   index.set(source.id,freeze({...source}));
  }
  const all=freeze([...index.values()]);
  const get=id=>index.get(id)||null;
  const list=category=>category===undefined?all:freeze(all.filter(item=>item.category===category));
  function project(id,state={}){
   const item=get(id);if(!item)return null;
   return {...state,id,name:item.name,kind:item.category,protected:state.protected??!!item.protected};
  }
  return freeze({get,list,project});
 }
 root.DungeonItemCatalogV1=freeze({version:'1.0.0',categories,create:createCatalog});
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
  const storing=mode==='store',verb=storing?'存放':'領取',moved=[];let done=false,busy=false,reason='',blocked=false;
  function step(x){
   if(busy)return {ok:false,reason:'操作進行中。'};
   if(done||reason)return {ok:false,reason:reason||'操作已結束。'};
   if(!storing&&x.key!=='close'&&!free()){blocked=true;reason='口袋空間不足，物品留在原處。';return {ok:false,capacityBlocked:true,reason};}
   busy=true;
   try{
    const r=execute(x);if(r.ok&&r.moved)moved.push(...r.moved);
    if(!r.ok||r.capacityBlocked){blocked=!!r.capacityBlocked;reason=r.reason||r.message||'無法繼續轉移。';}
    return r;
   }catch(error){reason='操作中斷，請重新檢視物品。';throw error;}finally{busy=false;}
  }
  function finish(interrupted=''){
   if(busy)throw Error('Cannot finish a transfer during execution');
   if(!done){if(interrupted&&!reason)reason=interrupted;done=true;if(moved.length)onFinish?.([...moved]);}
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
 for(const id of ['items.catalog','items.containers','scene.object-interaction','scene.action-flow','scene.animation-flow','ui.action-buttons'])root.DungeonEngineV1.register({id,version:'1.0.0',requires:['engine.registry']});
})(window);

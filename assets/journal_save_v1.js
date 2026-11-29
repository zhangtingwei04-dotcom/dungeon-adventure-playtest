/* Shared manual journal slots. Independent of autosave and campaign implementation. */
(function(root){'use strict';
 function create({key,valid,capacity=5}){
  if(typeof key!=='string'||typeof valid!=='function'||!Number.isInteger(capacity)||capacity<1||capacity>20)throw Error('Invalid journal configuration');
  const slotOK=n=>Number.isInteger(n)&&n>=1&&n<=capacity;
  function load(storage){
   try{
    const raw=storage.getItem(key);if(raw===null)return {status:'ok',entries:[]};
    const doc=JSON.parse(raw);
    if(doc?.format!=='dungeon-journal-v1'||!Array.isArray(doc.entries)||doc.entries.length>capacity)return {status:'invalid',entries:[]};
    const seen=new Set();
    for(const e of doc.entries){
     if(!e||!slotOK(e.slot)||seen.has(e.slot)||!Number.isSafeInteger(e.savedAt)||e.savedAt<0||!valid(e.state))return {status:'invalid',entries:[]};
     seen.add(e.slot);
    }
    return {status:'ok',entries:doc.entries};
   }catch(error){return {status:error instanceof SyntaxError?'invalid':'unavailable',entries:[]};}
  }
  const failed=status=>({ok:false,reason:status==='invalid'?'日記資料異常，已保護原有紀錄。':'無法存取日記，請確認裝置儲存空間。'});
  function list(storage){
   const result=load(storage);
   if(result.status!=='ok')return {...failed(result.status),slots:[]};
   return {ok:true,slots:Array.from({length:capacity},(_,i)=>{
    const e=result.entries.find(x=>x.slot===i+1);if(!e)return {slot:i+1,empty:true};
    const a=e.state;
    return {slot:e.slot,empty:false,scene:a.scene,worldMinutes:a.worldMinutes,savedAt:e.savedAt,recent:(a.travelLog||[]).slice(-3).filter(x=>x&&typeof x.message==='string').map(x=>({message:x.message.slice(0,200),thought:typeof x.thought==='string'?x.thought.slice(0,150):''}))};
   })};
  }
  function write(storage,slot,state,{overwrite=false,expectedSavedAt}={}){
   if(!slotOK(slot)||!valid(state))return {ok:false,reason:'目前進度無法儲存。'};
   const result=load(storage);if(result.status!=='ok')return failed(result.status);
   const existing=result.entries.find(e=>e.slot===slot);
   if(existing&&(!overwrite||existing.savedAt!==expectedSavedAt))return {ok:false,reason:'此頁已有日記，請重新確認覆蓋。'};
   try{
    const entry={slot,savedAt:Math.max(Date.now(),(existing?.savedAt||0)+1),state:JSON.parse(JSON.stringify(state))};
    if(!valid(entry.state))return {ok:false,reason:'目前進度無法儲存。'};
    const entries=[...result.entries.filter(e=>e.slot!==slot),entry].sort((a,b)=>a.slot-b.slot);
    storage.setItem(key,JSON.stringify({format:'dungeon-journal-v1',entries}));
    return {ok:true,slot,savedAt:entry.savedAt};
   }catch{return failed('unavailable');}
  }
  function read(storage,slot,expectedSavedAt){
   if(!slotOK(slot))return {ok:false,reason:'無效的日記頁。'};
   const result=load(storage);if(result.status!=='ok')return failed(result.status);
   const e=result.entries.find(x=>x.slot===slot);
   if(!e)return {ok:false,reason:'這一頁還沒有日記。'};
   if(expectedSavedAt!==undefined&&e.savedAt!==expectedSavedAt)return {ok:false,reason:'這一頁已變更，請重新閱讀。'};
   return {ok:true,state:e.state,savedAt:e.savedAt};
  }
  return Object.freeze({key,capacity,list,write,read});
 }
 root.DungeonJournalSaveV1=Object.freeze({version:'1.0.0',create});
})(window);

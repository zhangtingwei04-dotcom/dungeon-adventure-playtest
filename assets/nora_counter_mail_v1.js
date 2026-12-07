/* Story-neutral queue for letters explicitly registered at Nora's counter. */
(function(root){'use strict';
 const itemName='未拆封的信';
 const record=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 const key=x=>typeof x==='string'&&x.length<=96&&/^[a-z0-9][a-z0-9._:-]*$/i.test(x);
 function valid(state){
  if(state===undefined)return true;
  if(!record(state)||!Array.isArray(state.letters))return false;
  const ids=new Set();
  for(const letter of state.letters){
   if(!record(letter)||!key(letter.id)||ids.has(letter.id)||typeof letter.received!=='boolean'||!Array.isArray(letter.reminded))return false;
   const shifts=new Set();
   for(const shift of letter.reminded){
    if(!key(shift)||shifts.has(shift))return false;
    shifts.add(shift);
   }
   ids.add(letter.id);
  }
  return true;
 }
 function current(actor){
  if(!record(actor)||!valid(actor.noraMailV1))return null;
  return actor.noraMailV1?.letters.find(letter=>!letter.received)||null;
 }
 function enqueue(actor,id){
  if(!record(actor)||!key(id)||!valid(actor.noraMailV1))return false;
  const state=actor.noraMailV1??{letters:[]};
  if(state.letters.some(letter=>letter.id===id))return false;
  state.letters.push({id,received:false,reminded:[]});
  if(actor.noraMailV1===undefined)actor.noraMailV1=state;
  return true;
 }
 function pending(actor){return current(actor)?.id??null;}
 function shouldRemind(actor,shiftKey){
  const letter=current(actor);
  return !!letter&&key(shiftKey)&&!letter.reminded.includes(shiftKey);
 }
 function markReminded(actor,id,shiftKey){
  const letter=current(actor);
  if(!letter||letter.id!==id||!key(shiftKey)||letter.reminded.includes(shiftKey))return false;
  letter.reminded.push(shiftKey);
  return true;
 }
 function receive(actor,id){
  const letter=current(actor);
  if(!letter||letter.id!==id||!Array.isArray(actor.items)||actor.items.some(item=>typeof item!=='string'))return false;
  actor.items.push(itemName);
  if(root.DungeonCityCampaignSaveV1&&!root.DungeonCityCampaignSaveV1.valid(actor)){
   actor.items.pop();
   return false;
  }
  letter.received=true;
  return true;
 }
 root.DungeonNoraCounterMailV1=Object.freeze({valid,enqueue,pending,shouldRemind,markReminded,receive});
})(window);

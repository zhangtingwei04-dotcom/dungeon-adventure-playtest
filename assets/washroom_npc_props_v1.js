/* NPC props V1.2: pure display state; no clock, save, inventory or scheduling mutations. */
(function(root){'use strict';
function resolve(male="initial",female="away",luggage=false,femaleChest=true){
  const men=["initial","entry","bath","return","washed"],women=["away","entry","bath","forgotten"];
  if(!men.includes(male)||!women.includes(female))throw new Error("Unknown NPC state");
  return Object.freeze({hangingTowel:male!=="bath",benchTowel:male==="bath",sinkTowel:male!=="washed",femalePouch:female!=="away",luggage:!!luggage,femaleChest:!!femaleChest,foldedTowel:false,maleBag:false});
}
// Share the already approved towel positions, not the resident's gender or identity.
function withResident(props,phase){
  if(phase==="bath")return Object.freeze({...props,hangingTowel:false,benchTowel:true});
  if(phase==="return"&&!props.benchTowel)return Object.freeze({...props,hangingTowel:true,sinkTowel:false});
  return props;
}
root.DungeonWashroomNpcPropsV1=Object.freeze({resolve,withResident});
})(window);

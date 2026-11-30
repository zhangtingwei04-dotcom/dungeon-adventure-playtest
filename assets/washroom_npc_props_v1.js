/* NPC props V1.1: pure display state; no clock, save, inventory or scheduling mutations. */
(function(root){'use strict';
function resolve(male="initial",female="away",luggage=false){
  const men=["initial","entry","bath","return","washed"],women=["away","entry","bath","forgotten"];
  if(!men.includes(male)||!women.includes(female))throw new Error("Unknown NPC state");
  return Object.freeze({hangingTowel:male!=="bath",benchTowel:male==="bath",sinkTowel:male!=="washed",femalePouch:female!=="away",luggage:!!luggage,foldedTowel:false,maleBag:false});
}
root.DungeonWashroomNpcPropsV1=Object.freeze({resolve});
})(window);

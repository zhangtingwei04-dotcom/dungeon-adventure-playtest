/* Approved character concept; unconfirmed details remain provisional or unset. */
(function(root){'use strict';
 root.DungeonNpcCoreV1.register({
  id:'aino',name:'艾諾',romanizedName:'Aino',age:20,heightCm:165,gender:'unknown',
  bodyProfile:'aino',bathAccess:'free-only',bathAccessStatus:'provisional',
  appearance:{build:'纖細、肩膀較窄',face:'柔美、帶少年感',hair:'淺栗棕色蓬鬆短髮',voice:'輕柔、略偏高音'},
  personality:{everyday:'溫和、容易害羞',onDuty:'冷靜、果斷'},
  background:{education:'軍校出身',role:'見習隊員',roleStatus:'provisional',organization:null},
  // Approved combat direction; talent tier is provisional, not six assigned dice.
  combatConcept:{status:'confirmed-direction',schoolId:'school-1',schoolName:'天輝流',preferredLegacyTechnique:'逐光',preferredLegacyTechniqueStatus:'provisional',personalTheme:'星辰',personalBelief:'再微小的星火，也能照亮無邊夜色。',themeStatus:'confirmed',phaseLabel:'輝',phaseKey:'輝',style:'技巧型近戰',roles:['精準攻擊','反擊','同伴掩護'],talentTier:'天才',talentTierStatus:'provisional',innate:null,realm:null,weapon:null,skills:[],runtimeEnabled:false},
  home:'resident-room:aino',roomNumber:null,
  outfits:['military','daily'],initialOutfit:'daily',
  presentation:{sceneModel:false,interactionPortrait:true,portraitStatus:'pending',assetId:null}
 });
 root.DungeonEngineV1.register({id:'npc.catalog',version:'1.5.0',requires:['npc.core']});
})(window);

/* 苔棘鬃獸｜戰鬥呼吸變速 V1.0：只有視覺姿勢，無 HP／判定／存檔變化。
 * 12 distinct inhale/exhale cycles. Their duration varies without jumping phase.
 */
(function(root){'use strict';
 const periods=Object.freeze([4700,3400,5200,4200,5600,3300,4800,3900,5300,3500,4500,5100]);
 const strengths=Object.freeze([.86,.95,1.05,.93,.82,1.07,.96,.87,1.03,1.09,.88,.94]);
 const motifDuration=periods.reduce((a,b)=>a+b,0);
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const ease=u=>{const v=clamp(u);return v*v*(3-2*v)};
 const still=Object.freeze({dy:0,pitch:0,head:0,phase:0,period:0,stage:'still'});
 function sample(elapsed,{reduced=false}={}){
  if(reduced||!Number.isFinite(elapsed)||elapsed<0)return still;
  let t=elapsed%motifDuration,i=0;
  while(i<periods.length-1&&t>=periods[i])t-=periods[i++];
  const duration=periods[i],u=t/duration;
  // Inhale is a little quicker; exhale returns gently, no held maximum frame.
  const air=u<.43?ease(u/.43):1-ease((u-.43)/.57);
  const strength=strengths[i],dy=-2.25*strength*air;
  return {dy,pitch:-.008*air*strength,head:.18*air*strength,phase:u,
   period:duration,stage:u<.43?'inhale':'exhale'};
 }
 function applyPose(pose,breath,blend=1){
  const amount=clamp(blend);
  if(!amount||!breath||(!breath.dy&&!breath.pitch&&!breath.head))return pose;
  return {...pose,dy:(pose.dy||0)+breath.dy*amount,
   pitch:(pose.pitch||0)+breath.pitch*amount,
   head:(pose.head||0)+breath.head*amount};
 }
 root.DungeonBattleBreathingV1=Object.freeze({sample,applyPose,periods,motifDuration});
})(typeof window==='undefined'?globalThis:window);

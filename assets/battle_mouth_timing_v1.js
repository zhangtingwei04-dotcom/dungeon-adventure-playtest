/* 苔棘鬃獸單隻戰鬥驗收｜嘴部時序 V1.0
 * Draw-only timing adapter: does not change creature mouth art or battle outcomes.
 * No repeated alert-loop hard reset. Idle opening closes naturally; bite has no open-jaw plateau.
 */
(function(root){'use strict';
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const ease=v=>{const t=clamp(v);return t*t*(3-2*t);};
 const idleCycleMs=6800;
 const biteDurationMs=650;
 function idleJaw(elapsed,{tense=false,reduced=false}={}){
  if(reduced||!Number.isFinite(elapsed)||elapsed<0)return 0;
  const t=elapsed%idleCycleMs;
  const u=clamp((t-1300)/2600);
  if(u<=0||u>=1)return 0;
  // A single quiet breathing movement surrounded by extended closed-mouth pauses.
  return (tense?10:12)*Math.sin(Math.PI*u)**2;
 }
 function biteJaw(elapsed,{max=22}={}){
  if(!Number.isFinite(elapsed)||elapsed<0)return 0;
  const t=clamp(elapsed,0,biteDurationMs);
  if(t<=65)return 0;
  if(t<225)return Math.min(22,max)*ease((t-65)/160);
  if(t<285)return Math.min(22,max)*(1-ease((t-225)/60));
  return 0;
 }
 root.DungeonBattleMouthTimingV1=Object.freeze({idleJaw,biteJaw,idleCycleMs,biteDurationMs});
})(typeof window==='undefined'?globalThis:window);

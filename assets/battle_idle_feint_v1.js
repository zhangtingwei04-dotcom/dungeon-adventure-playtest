/* 苔棘鬃獸｜戰鬥待機左右試探：只改視覺，不改回合、距離、傷害或存檔。 */
(function(root){'use strict';
 const zero=Object.freeze({x:0,y:0,weight:0,stepTime:0,phase:'still',active:false});
 const cycleMs=10500;
 const smooth=t=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u);};
 function sample(elapsed,{enabled=true,reduced=false}={}){
  if(!enabled||reduced||!Number.isFinite(elapsed)||elapsed<0)return zero;
  const cycle=Math.floor(elapsed/cycleMs),t=elapsed%cycleMs;
  const hash=(Math.imul(cycle+19,0x9e3779b1)^Math.imul(cycle+7,0x85ebca6b))>>>0;
  const side=(hash>>>13)&1?1:-1;
  const first=side*(8+((hash>>>18)%5)),second=-side*(3+((hash>>>23)%3));
  const walk=(time,start,end,from,to,phase)=>{
   const u=(time-start)/(end-start),v=smooth(u),lift=Math.sin(Math.PI*u);
   return {x:from+(to-from)*v,y:-1.25*lift,weight:Math.max(0,.47*lift),stepTime:(time-start)*.92,phase,active:true};
  };
  if(t<1500)return zero;
  if(t<2500)return walk(t,1500,2500,0,first,'step-aside');
  if(t<3900)return {x:first,y:0,weight:0,stepTime:0,phase:'watch',active:true};
  if(t<5050)return walk(t,3900,5050,first,second,'change-side');
  if(t<6400)return {x:second,y:0,weight:0,stepTime:0,phase:'watch',active:true};
  if(t<7350)return walk(t,6400,7350,second,0,'return');
  return zero;
 }
 root.DungeonBattleIdleFeintV1=Object.freeze({sample,cycleMs});
})(typeof window==='undefined'?globalThis:window);

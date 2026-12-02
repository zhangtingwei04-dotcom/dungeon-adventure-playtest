/* 苔棘鬃獸｜戰鬥待機左右踏步 V3.0（僅限獨立戰鬥測試頁）
 * Staggered paw placement with world-space stance anchoring. Does not touch game state.
 */
(function(root){'use strict';
 const cycleMs=10500;
 const ease=t=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u);};
 const clamp=t=>Math.max(0,Math.min(1,t));
 const neutral=()=>({x:0,y:0,paws:[{x:0,lift:0},{x:0,lift:0}],weight:0,stepTime:0,phase:'still',active:false});
 function hold(x,phase='watch'){
  return {x,y:0,paws:[{x,lift:0},{x,lift:0}],weight:0,stepTime:0,phase,active:false};
 }
 function step(time,start,end,from,to,phase){
  const u=clamp((time-start)/(end-start));
  const left=clamp(u/.44),right=clamp((u-.48)/.44);
  const a=ease(left),b=ease(right);
  const lift=progress=>progress>0&&progress<1?3.8*Math.sin(Math.PI*progress):0;
  // Torso follows placed paws, rather than dragging them over the floor.
  return {x:from+(to-from)*(.35*a+.65*b),y:-.75*Math.sin(Math.PI*u),
   paws:[{x:from+(to-from)*a,lift:lift(left)},{x:from+(to-from)*b,lift:lift(right)}],
   weight:Math.max(0,lift(left),lift(right))/3.8,stepTime:(time-start),phase,active:true};
 }
 function sample(elapsed,{enabled=true,reduced=false}={}){
  if(!enabled||reduced||!Number.isFinite(elapsed)||elapsed<0)return neutral();
  const cycle=Math.floor(elapsed/cycleMs),t=elapsed%cycleMs;
  const hash=(Math.imul(cycle+19,0x9e3779b1)^Math.imul(cycle+7,0x85ebca6b))>>>0;
  const sign=(hash>>>13)&1?1:-1;
  const first=sign*(8+((hash>>>18)%3)),second=-sign*(5+((hash>>>23)%3));
  if(t<1500)return neutral();
  if(t<2500)return step(t,1500,2500,0,first,'step-aside');
  if(t<3900)return hold(first);
  if(t<5050)return step(t,3900,5050,first,second,'change-side');
  if(t<6400)return hold(second);
  if(t<7350)return step(t,6400,7350,second,0,'return');
  return neutral();
 }
 function recenter(previous,age,duration=440){
  if(!previous||!Number.isFinite(age)||age>=duration)return neutral();
  const u=clamp(age/duration),a=ease(clamp(u/.44)),b=ease(clamp((u-.48)/.44));
  const left=previous.paws?.[0]?.x??previous.x,right=previous.paws?.[1]?.x??previous.x;
  const lift=p=>p>0&&p<1?3.8*Math.sin(Math.PI*p):0;
  return {x:previous.x*(1-.35*a-.65*b),y:0,
   paws:[{x:left*(1-a),lift:lift(clamp(u/.44))},{x:right*(1-b),lift:lift(clamp((u-.48)/.44))}],
   weight:1,stepTime:age,phase:'recenter',active:true};
 }
 // Shift the lower leg texture opposite the torso's motion while a paw is planted.
 // The planted paw's world coordinate is invariant until it is lifted.
 function plantPose(pose,motion,scale=1){
  if(!motion?.active||!Array.isArray(pose?.legs)||!pose.legs.length)return pose;
  const size=Math.max(.15,Number(scale)||1),weights=[0,.23,.66,1,1];
  return {...pose,mode:'feint-step',dy:(pose.dy||0)+motion.weight*.8,pitch:(pose.pitch||0)+Math.max(-.021,Math.min(.021,motion.x*.002)),legs:pose.legs.map((leg,i)=>{
   const paw=motion.paws[i%2];
   const dx=(paw.x-motion.x)/size,dy=(-paw.lift-motion.y)/size;
   const move=p=>[p[0]+dx,p[1]+dy];
   return {...leg,foot:move(leg.foot),ankle:move(leg.ankle),
    rows:leg.rows.map((r,j)=>({...r,dx:r.dx+dx*(weights[j]??1),t:r.t+dy*(weights[j]??1)}))};
  })};
 }

 // Front-facing walk exaggeration for the isolated trial, not the live battle engine.
 // Two paws lift on alternating half-cycles while the rig keeps the original advance path.
 function frontApproachPose(pose,elapsed,scale=1,{enabled=true}={}){
  if(!enabled||!Array.isArray(pose?.legs)||pose.legs.length<2||!Number.isFinite(elapsed))return pose;
  const size=Math.max(.15,Number(scale)||1),phase=elapsed/900*2*Math.PI;
  const weights=[0,.2,.56,1,1];
  const legs=pose.legs.map((leg,i)=>{
   const cycle=phase+i*Math.PI;
   const lift=4.8*Math.pow(Math.max(0,Math.sin(cycle)),1.35)/size;
   const shift=Math.sin(cycle)*1.15/size;
   const moved=p=>[p[0]+shift,p[1]-lift];
   return {...leg,foot:moved(leg.foot),ankle:moved(leg.ankle),
    rows:leg.rows.map((r,j)=>({...r,dx:r.dx+shift*(weights[j]??1),t:r.t-lift*(weights[j]??1)}))};
  });
  return {...pose,mode:'front-approach-step',dy:(pose.dy||0)+1.5*(1-Math.cos(phase*2))*.5,pitch:(pose.pitch||0)+.012*Math.sin(phase),legs};
 }
 root.DungeonBattleIdleFeintV1=Object.freeze({sample,recenter,plantPose,frontApproachPose,cycleMs});
})(typeof window==='undefined'?globalThis:window);

/* Deterministic world-time life traces; no inventory, save or clock mutations. */
(function(root){'use strict';
 const hash=(seed,id,n,salt=0)=>{let h=2166136261;for(const ch of String(seed??0)+'|'+id+'|'+n+'|'+salt){h=Math.imul(h^ch.charCodeAt(0),16777619);}h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;return (h>>>0)/4294967296;};
 function sample(profile,seed,minute){
  const t=Math.max(0,Math.floor(Number(minute)||0)),span=profile.interval||20,slot=Math.floor(t/span),visits=[];
  for(let i=Math.max(0,slot-4);i<=slot;i++){
   const start=i*span,phase=profile.period(start%1440);
   if(hash(seed,profile.id,i)>phase.chance)continue;
   const from=start+Math.floor(hash(seed,profile.id,i,1)*4),until=Math.min(start+span,from+phase.min+Math.floor(hash(seed,profile.id,i,2)*(phase.max-phase.min+1)));
   if(t>=from)visits.push({from,until,kind:phase.kind,style:Math.floor(hash(seed,profile.id,i,3)*3)});
  }
  const active=visits.find(v=>t<v.until)||null,last=visits.filter(v=>t>=v.until).at(-1)||null;
  const age=last?t-last.until:Infinity,wet=Math.max(active?.kind==='bath'?.65:active?.kind==='wash'?.30:0,last?Math.max(0,1-age/(last.kind==='bath'?35:18))*(last.kind==='bath'?.75:.4):0);
  return {active,last,wet,age,slot};
 }
 const washroom=Object.freeze({id:'rental-washroom-life',interval:20,period(minute){
  if(minute>=300&&minute<1020)return {kind:'wash',chance:.23,min:4,max:8};
  if(minute>=1020&&minute<1380)return {kind:'bath',chance:.78,min:11,max:18};
  return {kind:'bath',chance:.22,min:7,max:14};
 }});
 function washroomState(seed,minute,actual={}){
  const trace=sample(washroom,seed,minute),active=trace.active,elapsed=active?minute-active.from:0;
  const real=Number.isSafeInteger(actual.entry)||Number.isSafeInteger(actual.bath);
  const count=n=>Number.isSafeInteger(n)&&n>0?n:0;
  const entry=real?count(actual.entry):active&& (active.kind==='wash'||elapsed<2||minute>=active.until-2)?1:0;
  const bath=real?count(actual.bath):active&&active.kind==='bath'&&elapsed>=2&&minute<active.until-2?1:0;
  return {entry,bath,bag:real?bath>0:!!active&&active.kind==='bath',towel:real?bath>0:!!active&&active.kind==='bath',wet:trace.wet,style:active?.style??0,simulated:!real};
 }
 root.DungeonLifeTracesV1=Object.freeze({sample,washroom,washroomState});
})(window);
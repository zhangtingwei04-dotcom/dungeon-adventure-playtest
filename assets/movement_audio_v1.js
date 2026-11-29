/* Lightweight procedural movement sounds; no recording or network dependency. */
(function(root){'use strict';
 const profiles=Object.freeze({wood:{steps:2,interval:.32,decay:.105,base:125,volume:.72,tail:.06},downstairs:{steps:5,interval:.27,decay:.13,base:103,volume:.85,tail:.08},upstairs:{steps:5,interval:.32,decay:.14,base:112,volume:.83,tail:.08}});
 function synth(kind){
  const p=profiles[kind]||profiles.wood,rate=24000;
  const samples=new Float32Array(Math.ceil(rate*((p.steps-1)*p.interval+.28)));
  let seed=kind==='upstairs'?317:kind==='downstairs'?711:219;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<p.steps;i++){
   const start=Math.round(rate*(i*p.interval+(i?random()*.036:0))),pitch=p.base*(.88+.24*random());
   const distance=kind==='downstairs'?1-i*.11:kind==='upstairs'?.65+i*.08:1-i*.10;
   let low=0,mid=0;
   for(let j=0;j<Math.round(rate*.26)&&start+j<samples.length;j++){
    const t=j/rate,n=random()*2-1;
    low+=.075*(n-low);mid+=.35*(n-mid);
    const attack=Math.min(1,t/.005),env=attack*Math.exp(-t/p.decay*4.2);
    const thud=Math.sin(2*Math.PI*pitch*t)*Math.exp(-t*35)*.37+Math.sin(2*Math.PI*pitch*1.65*t)*Math.exp(-t*50)*.13;
    const heel=(mid-low)*Math.exp(-t*42)*.56,grain=low*.25;
    const toe=t>.055?Math.sin(2*Math.PI*pitch*.8*(t-.055))*Math.exp(-(t-.055)*60)*.12:0;
    samples[start+j]+=(thud+heel+grain+toe)*env*p.volume*distance;
   }
  }
  return {samples,rate};
 }
 root.DungeonMovementAudioV1=Object.freeze({version:'1.0.0',profiles,synth});
})(window);

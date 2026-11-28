/* Paper-doll environmental overlay. Read-only: no actor/save/clock writes. */
(function(root){'use strict';
 function sample(view,ms,{reduced=false,unconscious=false,hpSweat=false}={}){
  const e=view?.effects||{},t=reduced?0:Math.max(0,ms);
  const shiver=Boolean(e.shiver&&!unconscious),sweat=Boolean(e.sweat&&!hpSweat&&!unconscious);
  const mist=Boolean(e.breathMist&&!unconscious),drips=Boolean(e.drips);
  return {shiver,sweat,mist,drips,reduced,wetLevel:e.wetLevel||0,
   shake:shiver&&!reduced?(Math.floor(t/125)%2?1:-1)*(e.shiverLevel===2?1:.6):0,
   sweatPhase:Math.floor(t/(e.sweatLevel===2?180:300))%6,
   mistPhase:Math.floor(t/180)%12,dripPhase:Math.floor(t/140)%10};
 }
 function signature(s){return [s.shiver,s.sweat,s.mist,s.drips,s.wetLevel,s.shake,s.sweat?s.sweatPhase:0,s.mist?s.mistPhase:0,s.drips?s.dripPhase:0].join(':');}
 function draw(ctx,s,{faceY=37,sweatX=42,sweatY=27,worn=true}={}){
  ctx.save();ctx.imageSmoothingEnabled=false;
  const dot=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),w,h);};
  if(s.sweat){
   const y=sweatY+Math.min(5,s.sweatPhase);
   dot(sweatX,y,1,2,'#b5dff1');dot(sweatX,y+1,1,1,'#6aaec8');
  }
  // Low-opacity breath from beside the mouth; no opaque cloud across the eyes.
  if(s.mist&&(s.reduced||s.mistPhase<8)){
   const q=s.reduced?2:s.mistPhase;
   const alpha=Math.max(.08,.52-q*.055);
   ctx.globalAlpha=alpha;
   dot(35+q,faceY+6,3,2,'#e2eff6');
   dot(38+q,faceY+5,3,2,'#e2eff6');
   dot(40+q,faceY+7,2,1,'#c0d5e4');
   ctx.globalAlpha=1;
  }
  // Only clothing has drip marks; keep skin and private-area masking unchanged.
  if(s.drips&&worn){
   const phase=s.reduced?2:s.dripPhase;
   for(const [x,y,offset] of [[14,78,0],[47,82,4],[35,105,6]]){
    const d=(phase+offset)%10;if(d>5)continue;
    dot(x,y+d,1,2,'#8dc9e0');dot(x,y+d+1,1,1,'#c4e6f2');
   }
  }
  ctx.restore();
 }
 root.DungeonCharacterEnvironmentEffectsV1=Object.freeze({version:'1.0.0',sample,signature,draw});
})(window);

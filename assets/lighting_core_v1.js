/* Shared lightweight 2D lighting: pure sampling, local sources, low-res canvas compositing. */
(function(root){
'use strict';
const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n));
const transmission=Object.freeze({open:1,half:.5,closed:.16});
const kinds=Object.freeze({natural:'natural',artificial:'artificial',magic:'magic',biological:'biological'});
// Shared adjacent-space light sampling. No light crosses a closed portal.
function adjacent({exterior,naturalReach=.48,lamps=[]}){
 const daylight=clamp((exterior.outsideBrightness-.10)/.98);
 const natural=daylight*naturalReach;
 const active=lamps.filter(v=>v.on);
 const artificial=active.reduce((sum,v)=>sum+clamp(v.strength),0);
 const total=natural+artificial;
 const color=total>0?exterior.color.map((n,i)=>Math.round((n*natural+active.reduce((sum,v)=>sum+v.color[i]*clamp(v.strength),0))/total)):[55,48,43];
 return {strength:clamp(.035+total),natural,artificial,color};
}
// A doorway transfers light only if the adjacent space actually has a source.
// Room emission is sampled from actual sources, independently of the viewer.
// Other rooms can supply their own source lists without changing the renderer.
// Shared interior daylight profile. Geometry-specific renderers place the
// local window bounce; the exterior sample remains the single clock/weather source.
function windowDaylight(exterior,{reach=.48,bounce=.28}={}){
 const level=clamp((exterior.outsideBrightness-.10)/.98);
 return {level,natural:level*reach,bounce:level*bounce,color:exterior.color};
}
function roomEmission({exterior,curtain='open',lamp=false,deskLamp=false}){
 return adjacent({exterior,naturalReach:.62*(transmission[curtain]??1),lamps:[
  {on:lamp,strength:.77,color:[255,204,133]},
  {on:deskLamp,strength:.26,color:[255,190,108]}
 ]});
}
function doorwayEmission({source,receiver,opening=0}){
 const intensity=clamp((source?.natural??0)+(source?.artificial??0));
 const ambient=clamp((receiver?.natural??0)+(receiver?.artificial??0));
 const contrast=clamp(intensity-ambient*.65);
 const p=clamp(opening);
 return {color:source?.color??[0,0,0],interior:intensity,
  seam:contrast*(1-p)*.75,spill:contrast*p*.72};
}
// Shared doorway cavity tone for near and distant views, independent of spill.
function doorwayCavity(emission,view='window'){
 const tint=view==='stairs'?[1.08,1.025,.90]:[1,1,1];
 const rgb=emission.color.map((c,i)=>Math.min(255,Math.round(c*tint[i])));
 const level=Math.min(.77,emission.interior);
 const factors=view==='stairs'?[.29,.64,.44]:[.34,.88,.71];
 return {rgb,stops:factors.map(f=>rgb.map(c=>Math.round(c*level*f)))};
}
function portalProjection({portal,open=false,bounds,receiver=null}){
 const strength=clamp((portal?.natural??0)+(portal?.artificial??0));
 const color=portal?.color??[55,48,43];
 const b=bounds??{x:.91,y:.17,w:.09,h:.72};
 // Match the complete visible threshold (door-opening clip and sill).
 // Include the jamb-side corner and outer floor-side corner, not only
 // the recessed inner sill line.
 const nearA=[b.x+b.w*.25,b.y+b.h*.93],nearB=[b.x+b.w*.98,b.y+b.h*.98];
 // Open the fan on the visible floor, not beyond the bottom of the screen.
 // Keep the threshold fixed; widen the far side toward the room centre.
 const length=.23+.135*strength;
 const farA=[nearA[0]-length,nearA[1]-.015];
 const farB=[nearB[0]-length*.86,Math.min(1.08,nearB[1]+.20)];
 const contrast=doorwayEmission({source:portal,receiver,opening:1}).spill/.72;
 // Keep some visible incident light even when both rooms are lit.
 const visible=receiver?strength*.42+contrast*.58:strength;
 return {strength:open?visible:0,seam:open?0:strength*.28,color,polygon:[nearA,nearB,farB,farA]};
}
function paintPortal(ctx,w,h,p,mode){
 if(!p||p.strength<=.001)return;
 const [a,b,c,d]=p.polygon;
 const trace=points=>{ctx.beginPath();for(let i=0;i<points.length;i++){const [x,y]=points[i];if(i===0)ctx.moveTo(x*w,y*h);else ctx.lineTo(x*w,y*h);}ctx.closePath();};
 const midpoint=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
 const near=midpoint(a,b),far=midpoint(c,d);
 const g=ctx.createLinearGradient(near[0]*w,near[1]*h,far[0]*w,far[1]*h);
 const rgb=p.color.map(Math.round).join(',');
 const alpha=p.strength*(mode==='cut'?.94:.33);
 g.addColorStop(0,'rgba('+ (mode==='cut'?'0,0,0':rgb)+','+alpha+')');
 // Hold the source brightness across the entire threshold.
 const gx=(far[0]-near[0])*w,gy=(far[1]-near[1])*h;
 const edgeProjection=Math.abs((b[0]-a[0])*w*gx+(b[1]-a[1])*h*gy)/(2*Math.max(1,gx*gx+gy*gy));
 g.addColorStop(Math.min(.35,edgeProjection+.025),'rgba('+(mode==='cut'?'0,0,0':rgb)+','+alpha+')');
 g.addColorStop(.55,'rgba('+(mode==='cut'?'0,0,0':rgb)+','+alpha*.51+')');
 g.addColorStop(1,'rgba('+(mode==='cut'?'0,0,0':rgb)+',0)');
 // Feather both sides of the fan with nested footprints. No additional
 // canvas, filter pass or full-screen layer is needed on mobile.
 const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
 ctx.save();ctx.fillStyle=g;
 for(const [inset,weight] of [[0,.13],[.06,.16],[.12,.22],[.18,.28],[.25,.34]]){
  ctx.globalAlpha=weight;
  // All layers start at both threshold corners; feather only the far fan.
  trace([a,b,lerp(c,d,inset),lerp(d,c,inset)]);
  ctx.fill();
 }
 ctx.restore();
}
function sample({exterior,curtain='open',lamp=false,deskLamp=false,windowX=.475,lampX=.5,lampY=.13,deskX=.805,deskY=.49,portal=null,doorOpen=false,doorX=.96,doorY=.68,doorBounds=null}){
 const t=transmission[curtain]??1;
 const daylight=clamp((exterior.outsideBrightness-.10)/.98);
 const natural=clamp((.055+daylight*.88)*t);
 const night=clamp(1-daylight*5);
 const base=clamp(.69-natural*.46-(lamp?.13:0)+night*.035,.17,.74);
 const receiver=roomEmission({exterior,curtain,lamp,deskLamp});
 const sources=[
  {id:'window',kind:kinds.natural,x:windowX,y:.47,rx:.40,ry:.67,strength:natural*.77,color:exterior.color},
  {id:'ceiling',kind:kinds.artificial,x:lampX,y:lampY+.19,rx:.62-night*.06,ry:.83-night*.055,strength:lamp?.98:0,color:[255,204,133]},
  {id:'desk',kind:kinds.artificial,x:deskX,y:deskY+.025,rx:.16,ry:.265,strength:deskLamp?(.90-daylight*.15):0,color:[255,190,108]},
  {id:'adjacent-door',kind:kinds.artificial,x:doorX,y:doorY,rx:.12,ry:.36,strength:doorOpen&&portal?(.42*clamp((portal.natural??0)+(portal.artificial??0))+.58*doorwayEmission({source:portal,receiver,opening:1}).spill/.72)*.95:0,color:portal?.color??[55,48,43]}
 ];
 return {base,natural,transmission:t,beam:clamp(daylight*t*.18),beamWidth:curtain==='closed'?.12:curtain==='half'?.52:1,beamColor:exterior.color,sources,portalProjection:portalProjection({portal,open:doorOpen,bounds:doorBounds??undefined,receiver})};
}
function interpolate(a,b,t){
 const mix=(x,y)=>x+(y-x)*t;
 return {...b,portalProjection:{...b.portalProjection,strength:mix(a.portalProjection.strength,b.portalProjection.strength),seam:mix(a.portalProjection.seam,b.portalProjection.seam),color:b.portalProjection.color.map((v,i)=>mix(a.portalProjection.color[i],v))},base:mix(a.base,b.base),natural:mix(a.natural,b.natural),beam:mix(a.beam,b.beam),beamWidth:mix(a.beamWidth,b.beamWidth),beamColor:b.beamColor.map((v,i)=>mix(a.beamColor[i],v)),sources:b.sources.map((v,i)=>({...v,strength:mix(a.sources[i].strength,v.strength),color:v.color.map((n,j)=>mix(a.sources[i].color[j],n))}))};
}
function paint(canvas,state){
 const ctx=canvas.getContext('2d');if(!ctx)return;
 const w=canvas.width,h=canvas.height;
 ctx.clearRect(0,0,w,h);ctx.globalCompositeOperation='source-over';
 ctx.fillStyle='rgba(19,22,32,'+state.base+')';ctx.fillRect(0,0,w,h);
 ctx.globalCompositeOperation='destination-out';
 for(const light of state.sources){
  if(light.strength<=0)continue;
  ctx.save();ctx.translate(light.x*w,light.y*h);ctx.scale(light.rx*w,light.ry*h);
  const g=ctx.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,'rgba(0,0,0,'+light.strength+')');g.addColorStop(.5,'rgba(0,0,0,'+(light.strength*.57)+')');g.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
 paintPortal(ctx,w,h,state.portalProjection,'cut');
 ctx.globalCompositeOperation='source-over';
 // Subtle tint, not a solid white spot or simulated ray tracing.
 for(const light of state.sources){
  if(light.strength<=0)continue;
  ctx.save();ctx.translate(light.x*w,light.y*h);ctx.scale(light.rx*w,light.ry*h);
  const g=ctx.createRadialGradient(0,0,0,0,0,1),rgb=light.color.map(Math.round).join(',');
  g.addColorStop(0,'rgba('+rgb+','+(light.strength*.10)+')');g.addColorStop(1,'rgba('+rgb+',0)');
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
 paintPortal(ctx,w,h,state.portalProjection,'tint');
}
root.DungeonLightingV1=Object.freeze({version:'1.3.8',kinds,transmission,adjacent,windowDaylight,roomEmission,doorwayEmission,doorwayCavity,portalProjection,sample,interpolate,paint});
})(window);

/* Ambient street pedestrians: one pass at a time, without changing game state. */
(function(root){
 'use strict';
 // Footfall points traced from the marked route, from the near-right road edge
 // to the bend. Coordinates are in the original 1100×620 street canvas.
 // Columns: time, x, sole y, fog depth, and visually calibrated height.
 const path=[[0,1145,573,116,116],[1.5,1040,555,106,106],[3.1,948,539,94,94],[4.8,859,495,81,84],[6.7,774,479,68,75],[8.5,703,458,56,66],[10.3,650,435,46,57],[12.2,580,435,38,48],[14.1,516,424,31,39],[16.1,462,398,25,31],[18.4,407,376,20,23],[21,351,357,14,14]];
 const routeStart=4.8,routeDuration=8.7,pace=.68,duration=(routeDuration-routeStart)/pace,spriteScale=2.00, strideRatio=.54;
 const lerp=(a,b,t)=>a+(b-a)*t;
 const smooth=(a,b,t)=>{const x=Math.min(1,Math.max(0,(t-a)/(b-a)));return x*x*(3-2*x);};
 // Interpolate through the anchors without sharp kinks or overshooting them.
 function coord(i,k,f){
  const a=path[i],b=path[i+1],prev=path[i-1],next=path[i+2],dt=b[0]-a[0];
  const slope=(u,v)=>(v[k]-u[k])/(v[0]-u[0]);
  const sec=slope(a,b);
  const limit=(x,y)=>x*y>0?2*x*y/(x+y):0;
  const m0=prev?limit(slope(prev,a),sec):sec,m1=next?limit(sec,slope(b,next)):sec;
  return lerp(a[k],b[k],f*f*(3-2*f))+dt*(f*(1-f)**2*m0-f*f*(1-f)*m1);
 }
 function groundAt(t){
  const i=path.findIndex(row=>row[0]>t)-1,a=path[i],b=path[i+1],f=(t-a[0])/(b[0]-a[0]);
  return {x:coord(i,1,f),y:coord(i,2,f),h:coord(i,4,f)*spriteScale,baseHeight:coord(i,3,f)};
 }
 // Base the next gait pose on distance covered in character-height units.
 // One full two-foot cycle moves about half a character height.
 const sampleRate=120, phases=[0];
 for(let i=1;i<=Math.ceil(routeDuration*sampleRate);i++){
  const p=groundAt((i-1)/sampleRate),q=groundAt(i/sampleRate);
  phases[i]=phases[i-1]+Math.hypot(q.x-p.x,q.y-p.y)/(strideRatio*(p.h+q.h)*.5);
 }
 function phaseAt(progress){
  const sample=progress*sampleRate,i=Math.min(phases.length-2,Math.floor(sample));
  return lerp(phases[i],phases[i+1],sample-i);
 }
 function poseAt(t,inbound=false){
  if(!Number.isFinite(t)||t<0||t>=duration)return null;
  const progress=inbound?routeDuration-t*pace:routeStart+t*pace;
  const phase=inbound?phaseAt(routeDuration)-phaseAt(progress):phaseAt(progress);
  const p=groundAt(progress);
  return {...p,frame:Math.floor(phase*8)%8,phase,opacity:smooth(0,.8,t)*(1-smooth(duration-.8,duration,t))};
 }
 // Marked lane on the stone road just outside the left curb. The trace was
 // converted from the user's second image panel to the 1100 x 620 canvas.
 const leftCurbTrace=[[393.7,300.4],[406,301.7],[418.3,302.9],[430.6,307.8],[442.9,313.3],[455.2,319.5],[467.5,328],[479.8,336.6],[492.1,346.4],[504.4,356.9]];
 function leftTraceX(y){
  const i=leftCurbTrace.findIndex(row=>row[0]>=y),[ay,ax]=leftCurbTrace[i-1],[by,bx]=leftCurbTrace[i];
  return lerp(ax,bx,(y-ay)/(by-ay));
 }
 function leftGround(u){
  const y=403+74*u+26*u*u;
  return {x:leftTraceX(y),y,h:75+60*u,baseHeight:41+23*u};
 }
 const leftPhases=[0], leftSamples=Math.ceil(duration*sampleRate);
 for(let i=1;i<=leftSamples;i++){
  const p=leftGround((i-1)/leftSamples),q=leftGround(i/leftSamples);
  leftPhases[i]=leftPhases[i-1]+Math.hypot(q.x-p.x,q.y-p.y)/(.42*(p.h+q.h)*.5);
 }
 function poseAtLeft(t,returning=false){
  if(!Number.isFinite(t)||t<0||t>=duration)return null;
  const forward=t/duration,u=returning?1-forward:forward,sample=u*leftSamples,i=Math.min(leftSamples-1,Math.floor(sample));
  const at=lerp(leftPhases[i],leftPhases[i+1],sample-i);
  const phase=returning?leftPhases[leftSamples]-at:at;
  return {...leftGround(u),frame:Math.floor(phase*8)%8,phase,opacity:smooth(0,.8,t)*(1-smooth(duration-.8,duration,t))};
 }
 // Weight-bearing boot's contact point in each 144 x 256 inbound pose.
 const inboundSoleX=[92,91,81,88,90,76,80,107];
 const returnSoleX=[76,67,78,75,66,67,66,66];
 const leftSoleX=[69,69,70,77,76,78,79,77];
 function drawContact(a,x,y,rx,ry,opacity){
  const contact=a.createRadialGradient(x,y,0,x,y,rx);
  contact.addColorStop(0,'rgba(30,23,16,'+opacity+')');
  contact.addColorStop(1,'rgba(30,23,16,0)');
  a.fillStyle=contact;a.beginPath();a.ellipse(x,y,rx,ry,0,0,Math.PI*2);a.fill();
 }
 const allDirections=[true,'left',false,'left-return'];
 const liveGaps=[14,20,16,23];
 function streetPassAt(elapsed,mode=''){
  const preview=mode==='all'||mode==='mixed'||mode==='left-return'||mode==='1'||mode==='inbound';
  const directions=mode==='all'?allDirections:mode==='mixed'?[true,'left']:mode==='left-return'?[true,'left-return']:mode==='1'?[false]:mode==='inbound'?[true]:allDirections;
  const lead=preview?0:1.7;
  let clock=elapsed-lead;
  if(clock<0)return {next:-clock};
  if(!preview)clock%=directions.length*duration+liveGaps.reduce((a,b)=>a+b,0);
  for(let i=0;i<directions.length;i++){
   const gap=preview?1:liveGaps[i];
   if(clock<duration)return {direction:directions[i],time:clock};
   clock-=duration;
   if(preview&&i===directions.length-1)return {};
   if(clock<gap)return {next:gap-clock};
   clock-=gap;
  }
  return {};
 }
 function mount(doc){
  const surface=doc.createElement('canvas');surface.width=150;surface.height=256;
  const a=surface.getContext('2d');
  function paint(g,sheet,time,light,inbound=false){
   const returning=inbound==='left-return',left=inbound==='left'||returning;
   const p=left?poseAtLeft(time,returning):poseAt(time,inbound);
   if(!p||!sheet?.naturalWidth||!a)return null;
   const sw=sheet.naturalWidth/4,sh=sheet.naturalHeight/2;
   const w=p.h*sw/sh,h=p.h,ox=Math.floor(p.x-w*.5-4),oy=Math.floor(p.y-h-5);
   a.clearRect(0,0,surface.width,surface.height);a.save();
   a.translate(-ox,-oy);
   const settle=inbound?h*.016:0;
   if(inbound){
    const fx=p.x+((returning?returnSoleX[p.frame]:left?leftSoleX[p.frame]:inboundSoleX[p.frame])/144-.5)*w,fy=p.y+settle-h*(2/256);
    drawContact(a,p.x+3,fy+1,w*.33,h*.028,.18);
    drawContact(a,fx,fy,w*.14,h*.013,.40);
   }else{
   const contact=a.createRadialGradient(p.x,p.y-1,0,p.x,p.y-1,w*.25);
   contact.addColorStop(0,'rgba(32,24,18,.24)');contact.addColorStop(1,'rgba(32,24,18,0)');
   a.fillStyle=contact;a.beginPath();a.ellipse(p.x,p.y-1,w*.25,h*.035,0,0,Math.PI*2);a.fill();
   }
   if('filter' in a)a.filter='brightness('+(0.51+light.brightness*.48).toFixed(3)+') saturate(.83)';
   const cell=p.frame;
   a.drawImage(sheet,(cell%4)*sw,Math.floor(cell/4)*sh,sw,sh,p.x-w*.5,p.y-h+settle,w,h);
   a.restore();
   g.save();g.globalAlpha=p.opacity*(1-light.mist*lerp(.11,.48,smooth(107,20,p.baseHeight)));
   g.drawImage(surface,ox,oy);
   g.restore();
   return p;
  }
  return {paint};
 }
 const api=Object.freeze({poseAt,poseAtLeft,streetPassAt,mount,duration});
 if(typeof module==='object'&&module.exports)module.exports=api;else root.DungeonStreetPasserbyTrialV1=api;
})(typeof window==='object'?window:globalThis);

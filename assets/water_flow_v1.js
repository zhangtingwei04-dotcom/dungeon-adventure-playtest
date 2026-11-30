/* Reusable visual-only water emitters. No game time, inventory, or save mutations. */
(function(root){'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function create({canvas,width,height,emitters=[],requestFrame=fn=>root.requestAnimationFrame(fn),cancelFrame=id=>root.cancelAnimationFrame(id),reducedMotion=()=>false}={}){
 if(!canvas||!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Invalid water canvas');
 const g=canvas.getContext('2d');if(!g)throw Error('No canvas context');
 const states=new Map();for(const e of emitters){if(!e.id||states.has(e.id)||![e.x,e.y,e.endX,e.endY].every(Number.isFinite)||e.endY<=e.y)throw Error('Invalid water emitter');states.set(e.id,{...e,target:0,level:0,fill:0});}
 let frame=null,last=null,phase=0,suspended=false,destroyed=false;
 const clear=()=>g.clearRect(0,0,canvas.width,canvas.height);
 const active=()=>[...states.values()].some(e=>e.target>0||e.level>.002||e.fill>.002);
 function render(){clear();g.save();g.scale(canvas.width/width,canvas.height/height);
 for(const e of states.values()){const a=e.level,fill=e.fill;if(a<.002&&fill<.002)continue;const w=e.width??2.6,rx=e.rippleX??5,ry=e.rippleY??1.7;const t=reducedMotion()?0:phase;
 if(fill>.002){g.fillStyle='rgba(131,177,186,'+(fill*.18)+')';g.beginPath();g.ellipse(e.endX,e.endY,rx*1.25,ry*1.2,0,0,Math.PI*2);g.fill();}
 if(a>.002){g.lineCap='round';g.strokeStyle='rgba(156,208,224,'+(a*.58)+')';g.lineWidth=w;g.beginPath();g.moveTo(e.x,e.y);g.quadraticCurveTo((e.x+e.endX)/2+.35*Math.sin(t*12),(e.y+e.endY)/2,e.endX,e.endY);g.stroke();g.strokeStyle='rgba(238,249,247,'+(a*.85)+')';g.lineWidth=w*.35;g.beginPath();g.moveTo(e.x-.35,e.y);g.lineTo(e.endX-.2,e.endY);g.stroke();
 for(let j=0;j<3;j++){const p=(t*2.2+j/3)%1;g.strokeStyle='rgba(240,252,255,'+(a*(1-p)*.65)+')';g.lineWidth=.55;g.beginPath();g.ellipse(e.endX,e.endY,Math.max(.2,p*rx),Math.max(.15,p*ry),0,0,Math.PI*2);g.stroke();}
 if(!reducedMotion())for(let j=0;j<4;j++){const p=(t*3+j/4)%1;g.fillStyle='rgba(223,248,255,'+(a*(1-p)*.75)+')';g.beginPath();g.arc(e.endX+(j%2?1:-1)*p*rx,e.endY-Math.sin(Math.PI*p)*3,.55,0,Math.PI*2);g.fill();}
 }}g.restore();}
 function step(now){frame=null;if(suspended||destroyed)return;const dt=last===null?1/60:clamp((now-last)/1000,0,.05);last=now;phase+=dt;for(const e of states.values()){e.level+=(e.target-e.level)*Math.min(1,dt*11);e.fill+=(e.target-e.fill)*Math.min(1,dt*(e.target?4:2.8));if(e.target===0&&e.level<.002)e.level=0;if(e.target===0&&e.fill<.002)e.fill=0;}render();if(active())schedule();else last=null;}
 function schedule(){if(frame===null&&!suspended&&!destroyed&&active())frame=requestFrame(step);}
 function set(id,value){const e=states.get(id);if(!e||destroyed||!Number.isFinite(value))return false;e.target=clamp(value,0,1);if(reducedMotion()){e.level=e.target;e.fill=e.target;render();if(frame!==null)cancelFrame(frame);frame=null;last=null;}else schedule();return true;}
 function stopAll({immediate=false}={}){for(const e of states.values()){e.target=0;if(immediate){e.level=0;e.fill=0;}}if(immediate){if(frame!==null)cancelFrame(frame);frame=null;last=null;clear();}else if(reducedMotion()){for(const e of states.values()){e.level=0;e.fill=0;}clear();}else schedule();}
 function suspend(){suspended=true;stopAll({immediate:true});}
 function resume(){if(!destroyed)suspended=false;}
 function destroy(){suspend();destroyed=true;}
 return Object.freeze({set,stopAll,suspend,resume,destroy,active,snapshot:()=>Array.from(states.values(),e=>({id:e.id,target:e.target,level:e.level,fill:e.fill}))});
}
// Floor runoff: optional scene-local geometry, independent of faucet emitters.
function createRunoff({canvas,width=1280,height=720,polygon,paths,requestFrame=fn=>root.requestAnimationFrame(fn),cancelFrame=id=>root.cancelAnimationFrame(id),reducedMotion=()=>false}={}){
 const g=canvas?.getContext('2d');if(!g||!Array.isArray(polygon)||polygon.length<3||!Array.isArray(paths)||!paths.length)throw Error('Invalid runoff geometry');
 let frame=null,last=null,phase=0,level=0,target=0,wet=0,extent=0,activePaths=paths,area=null;
 const clear=()=>g.clearRect(0,0,canvas.width,canvas.height);
 const point=(p,t)=>{const u=1-t;return [u*u*p[0]+2*u*t*p[2]+t*t*p[4],u*u*p[1]+2*u*t*p[3]+t*t*p[5]];};
 // Each stall defines a broad wet footprint and independent downhill paths.
 function outline(t,scale){
  const [sx,sy]=area.source,points=area.outline,amount=Math.max(.08,extent)*scale;
  return points.map(([x,y],i)=>{const wave=1+.018*Math.sin(i*2.37+t*1.9)+.012*Math.cos(i*3.9-t*2.5);return [sx+(x-sx)*amount*wave,sy+(y-sy)*amount*wave];});
 }
 function shape(points){g.beginPath();points.forEach(([x,y],i)=>{const next=points[(i+1)%points.length],prev=points[(i+points.length-1)%points.length];if(!i)g.moveTo((prev[0]+x)/2,(prev[1]+y)/2);g.quadraticCurveTo(x,y,(x+next[0])/2,(y+next[1])/2);});g.closePath();}
 function draw(){clear();if(wet<.004&&level<.004)return;g.save();g.scale(canvas.width/width,canvas.height/height);g.beginPath();polygon.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.clip();g.lineCap='round';
  const t=reducedMotion()?2:phase;
  if(area){
   // Broad translucent floor film: preserve the underlying stone and grout.
   const boundary=outline(t,1);shape(boundary);g.fillStyle='rgba(42,52,50,'+(.23*wet)+')';g.fill();
   shape(outline(t,.96));g.fillStyle='rgba(133,161,158,'+(.22*wet)+')';g.fill();
   shape(boundary);g.clip();
   const [sx,sy]=area.source,[dx,dy]=area.drain;
   const sheen=g.createLinearGradient(sx,sy,dx,dy);sheen.addColorStop(0,'rgba(201,224,217,'+(.19*wet)+')');sheen.addColorStop(.42,'rgba(180,203,195,'+(.09*wet)+')');sheen.addColorStop(.77,'rgba(231,236,221,'+(.15*wet)+')');sheen.addColorStop(1,'rgba(112,143,139,'+(.07*wet)+')');
   g.fillStyle=sheen;g.fillRect(0,0,width,height);
   // Moving soft, irregular bands across the wet floor, not rigid streams.
   activePaths.forEach((p,i)=>{
    const w=p[6],reach=Math.min(1,extent*1.3);
    for(let k=0;k<4;k++){const f=(t*(.24+k*.045)+i*.17+k*.271)%1;if(f>reach)continue;const q=point(p,f),r=point(p,Math.min(1,f+.12+k*.035));const off=Math.sin(k*3.6+i)*w*.38*Math.sin(Math.PI*f);
     g.strokeStyle='rgba(189,214,204,'+(.075*wet*Math.sin(Math.PI*f)*(.35+.65*level))+')';g.lineWidth=Math.max(2,w*(.28+k*.10));g.beginPath();g.moveTo(q[0]+off*.35,q[1]+off);g.quadraticCurveTo((q[0]+r[0])/2+off*.35,(q[1]+r[1])/2+off+Math.sin(t*3+i)*3,r[0]+off*.35,r[1]+off);g.stroke();}
    for(let k=0;k<15;k++){const f=(t*(.28+(k%3)*.07)+k*.137+i*.19)%1;if(f>reach)continue;const q=point(p,f),r=point(p,Math.min(1,f+.025+.035*Math.sin(k*2.1)**2)),off=Math.sin(k*4.1+i)*w*.55*Math.sin(Math.PI*f),fade=Math.sin(Math.PI*f);
     g.lineWidth=.45+(k%3)*.25;g.strokeStyle='rgba(228,239,227,'+(wet*fade*(.10+(k%3)*.04)*(.3+.7*level))+')';g.beginPath();g.moveTo(q[0]+off*.35,q[1]+off);g.quadraticCurveTo((q[0]+r[0])/2+off*.35,(q[1]+r[1])/2+off+Math.sin(t*4+k)*1.2,r[0]+off*.35,r[1]+off);g.stroke();}
   });
   // Small surface disturbances at the curtain and the drain, only while water moves.
   for(const [cx,cy,rx,ry] of [[sx,sy,area.ripple||24,(area.ripple||24)*.23],[dx,dy,14,3.5]])for(let k=0;k<4;k++){const f=(t*1.25+k/4)%1;g.lineWidth=.65;g.strokeStyle='rgba(226,240,230,'+(wet*(.12+.12*level)*(1-f))+')';g.beginPath();g.ellipse(cx,cy,Math.max(.5,f*rx),Math.max(.3,f*ry),0,0,Math.PI*2);g.stroke();}
  }else{
   // Compatibility for existing callers that supply paths without a broad footprint.
   activePaths.forEach((p,i)=>{const reach=Math.min(1,extent*1.3);g.lineWidth=p[6];g.strokeStyle='rgba(145,181,174,'+(.16*wet)+')';g.beginPath();for(let j=0;j<=18;j++){const q=point(p,j/18*reach);j?g.lineTo(...q):g.moveTo(...q);}g.stroke();});
  }
  g.restore();
 }
 function step(now){frame=null;const dt=last===null?1/60:clamp((now-last)/1000,0,.06);last=now;phase+=dt;
  level+=(target-level)*Math.min(1,dt*(target?3.8:2.7));
  wet+=(target-wet)*Math.min(1,dt*(target?2.4:1.25));
  extent+=(target-extent)*Math.min(1,dt*(target?1.55:.55));
  if(!target&&level<.004)level=0;if(!target&&wet<.004)wet=0;
  draw();if(target||level||wet)schedule();else{last=null;extent=0;canvas.hidden=true;}
 }
 function schedule(){if(frame===null)frame=requestFrame(step);}
 function start(nextPaths=paths,nextArea=null){if(!Array.isArray(nextPaths)||!nextPaths.length)return false;if(nextArea&&(!Array.isArray(nextArea.outline)||nextArea.outline.length<3||![nextArea.source,nextArea.drain,...nextArea.outline].every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))))return false;activePaths=nextPaths;area=nextArea;phase=0;extent=0;target=1;canvas.hidden=false;if(reducedMotion()){level=wet=extent=1;phase=2;draw();}else schedule();return true;}
 function stop({immediate=false}={}){target=0;if(immediate||reducedMotion()){if(frame!==null)cancelFrame(frame);frame=null;last=null;phase=0;level=wet=extent=0;clear();canvas.hidden=true;}else if(level>0||wet>0)schedule();else{clear();canvas.hidden=true;}}
 return Object.freeze({start,stop,snapshot:()=>({target,level,wet,extent,active:!!(target||level||wet)})});
}
root.DungeonWaterFlowV1=Object.freeze({version:'1.3.0',create,createRunoff});
})(typeof window!=='undefined'?window:globalThis);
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
 // Feathered blue-gray water film with moving reflections.
 function patch(x,y,rx,ry,opacity,color,angle=0){
  if(rx<.5||ry<.5||opacity<.001)return;
  g.save();g.translate(x,y);g.rotate(angle);g.scale(rx,ry);
  const grad=g.createRadialGradient(0,0,0,0,0,1);
  grad.addColorStop(0,'rgba('+color+','+opacity+')');grad.addColorStop(.43,'rgba('+color+','+(opacity*.87)+')');grad.addColorStop(.78,'rgba('+color+','+(opacity*.32)+')');grad.addColorStop(1,'rgba('+color+',0)');
  g.fillStyle=grad;g.fillRect(-1,-1,2,2);g.restore();
 }
 function draw(){clear();if(wet<.004&&level<.004)return;g.save();g.scale(canvas.width/width,canvas.height/height);g.beginPath();polygon.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.clip();g.lineCap='round';
  const t=reducedMotion()?2:phase,spread=Math.max(.025,extent),motion=.20+.80*level;
  if(area){
   const [sx,sy]=area.source,[dx,dy]=area.drain,reach=Math.min(1,spread*1.15),xs=area.outline.map(p=>p[0]),ys=area.outline.map(p=>p[1]);
   const rx=(Math.max(...xs)-Math.min(...xs))*.47,ry=(Math.max(...ys)-Math.min(...ys))*.43;
   const cx=(Math.max(...xs)+Math.min(...xs))/2,cy=(Math.max(...ys)+Math.min(...ys))/2;
   // Main water sheet: direct filled footprint, as in the visibly working V227.
   // Do not rely solely on transformed radial gradients for the visible water.
   const boundary=area.outline.map(([x,y],i)=>{const wave=1+.012*Math.sin(i*2.37+t*2.2);return [sx+(x-sx)*spread*wave,sy+(y-sy)*spread*wave];});
   g.beginPath();
   boundary.forEach(([x,y],i)=>{const prev=boundary[(i+boundary.length-1)%boundary.length],next=boundary[(i+1)%boundary.length];if(!i)g.moveTo((prev[0]+x)/2,(prev[1]+y)/2);g.quadraticCurveTo(x,y,(x+next[0])/2,(y+next[1])/2);});
   g.closePath();g.fillStyle='rgba(119,155,166,'+(.53*wet)+')';g.fill();
   // Visible blue-gray wet field, growing out from the curtain.
   patch(sx+(cx-sx)*spread,sy+(cy-sy)*spread,rx*spread,ry*spread,.18*wet,'112,146,153');
   patch(sx,sy+5,Math.max(2,(area.ripple||24)*1.75*spread),Math.max(1,14*spread),.33*wet,'115,153,164');
   // Overlapping shallow wet areas, separated softly along the stone floor.
   activePaths.forEach((p,i)=>{
    const w=p[6];
    for(let k=0;k<3;k++){const f=(.18+k*.28)*reach,q=point(p,f),size=(.70+.22*k)*spread;
     patch(q[0],q[1],Math.max(1,w*1.32*size),Math.max(1,w*.46*size),.09*wet,'112,145,157',-.12);
    }
    // Wide moving surface waves, legible even at phone-scale scene resolution.
    // Curved cross-flow crests travel downhill while the underlying stone remains visible.
    for(let k=0;k<8;k++){
     const f=(t*(.39+(k%3)*.055)+k*.125+i*.093)%1;if(f>reach)continue;
     const q=point(p,f),r=point(p,Math.min(1,f+.025));
     const angle=Math.atan2(r[1]-q[1],r[0]-q[0]),nx=-Math.sin(angle),ny=Math.cos(angle);
     const span=w*(.37+.45*Math.sin(Math.PI*f))*(.78+.22*Math.sin(k*2.1+i)**2),fade=Math.min(1,f*8,(1-f)*9),bend=5+span*.15;
     const x=q[0]-nx*span,y=q[1]-ny*span,xx=q[0]+nx*span,yy=q[1]+ny*span;
     const grad=g.createLinearGradient(x,y,xx,yy);grad.addColorStop(0,'rgba(255,241,215,0)');grad.addColorStop(.24,'rgba(255,241,215,'+(wet*motion*fade*.32)+')');grad.addColorStop(.55,'rgba(255,248,232,'+(wet*motion*fade*.68)+')');grad.addColorStop(.83,'rgba(255,241,215,'+(wet*motion*fade*.25)+')');grad.addColorStop(1,'rgba(255,241,215,0)');
     g.strokeStyle=grad;g.lineWidth=1.4+(k%3)*.45;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(q[0]+Math.cos(angle)*bend,q[1]+Math.sin(angle)*bend,xx,yy);g.stroke();
    }
    // Broad moving highlights with feathered ends; they follow the downhill paths.
    for(let k=0;k<5;k++){const f=(t*(.20+k*.035)+i*.21+k*.207)%1;if(f>reach)continue;
     const q=point(p,f),r=point(p,Math.min(1,f+.045)),off=Math.sin(k*4.1+i)*w*.47*Math.sin(Math.PI*f),angle=Math.atan2(r[1]-q[1],r[0]-q[0]),fade=Math.sin(Math.PI*f);
     patch(q[0]+off*.32,q[1]+off,Math.max(2,w*(.62+k*.10)),Math.max(1,w*(.095+k*.013)),wet*motion*fade*(.22+(k%3)*.055),'248,232,207',angle);
    }
    // Fine short reflections, never continuous bright lines.
    for(let k=0;k<12;k++){const f=(t*(.31+(k%3)*.07)+k*.137+i*.19)%1;if(f>reach)continue;
     const q=point(p,f),r=point(p,Math.min(1,f+.018+.025*Math.sin(k*2.1)**2)),off=Math.sin(k*4.1+i)*w*.60*Math.sin(Math.PI*f),fade=Math.sin(Math.PI*f);
     const x=q[0]+off*.32,y=q[1]+off,xx=r[0]+off*.32,yy=r[1]+off,midX=(x+xx)/2,midY=(y+yy)/2;
     if(Math.hypot(xx-x,yy-y)<.1)continue;
     const grad=g.createLinearGradient(x,y,xx,yy);grad.addColorStop(0,'rgba(255,242,221,0)');grad.addColorStop(.45,'rgba(255,242,221,'+(wet*motion*fade*(.38+(k%3)*.09))+')');grad.addColorStop(1,'rgba(255,242,221,0)');
     g.strokeStyle=grad;g.lineWidth=1.25+(k%3)*.38;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(midX,midY+Math.sin(t*4+k)*.8,xx,yy);g.stroke();
    }
   });
   for(const [x,y,r] of [[sx,sy+4,area.ripple||24],[dx,dy,13]])for(let k=0;k<3;k++){const f=(t*1.2+k/3)%1;g.strokeStyle='rgba(252,237,213,'+(wet*motion*.40*(1-f))+')';g.lineWidth=1.35;g.beginPath();g.ellipse(x,y,Math.max(.5,f*r),Math.max(.3,f*r*.19),0,Math.PI*2);g.stroke();}
  }else{activePaths.forEach(p=>{const q=point(p,spread*.5);patch(q[0],q[1],p[6]*spread,p[6]*spread*.35,.11*wet,'70,55,40');});}
  // Keep existing drain grates readable. Erase only this transparent effects layer.
  if(area?.drainMasks){g.save();g.globalCompositeOperation='destination-out';g.fillStyle='#000';for(const mask of area.drainMasks){g.beginPath();if(mask.ellipse)g.ellipse(...mask.ellipse,0,0,Math.PI*2);else if(mask.polygon){mask.polygon.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();}g.fill();}g.restore();}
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
 function start(nextPaths=paths,nextArea=null){if(!Array.isArray(nextPaths)||!nextPaths.length)return false;if(nextArea&&(!Array.isArray(nextArea.outline)||nextArea.outline.length<3||![nextArea.source,nextArea.drain,...nextArea.outline].every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))))return false;activePaths=nextPaths;area=nextArea;phase=0;extent=.58;wet=.72;level=.55;target=1;canvas.hidden=false;if(reducedMotion()){level=wet=extent=1;phase=2;draw();}else{draw();schedule();}return true;}
 function stop({immediate=false}={}){target=0;if(immediate||reducedMotion()){if(frame!==null)cancelFrame(frame);frame=null;last=null;phase=0;level=wet=extent=0;clear();canvas.hidden=true;}else if(level>0||wet>0)schedule();else{clear();canvas.hidden=true;}}
 return Object.freeze({start,stop,snapshot:()=>({target,level,wet,extent,active:!!(target||level||wet)})});
}
root.DungeonWaterFlowV1=Object.freeze({version:'1.7.0',create,createRunoff});
})(typeof window!=='undefined'?window:globalThis);
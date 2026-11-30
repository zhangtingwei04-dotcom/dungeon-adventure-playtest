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
 let frame=null,last=null,phase=0,level=0,target=0,activePaths=paths;
 const clear=()=>g.clearRect(0,0,canvas.width,canvas.height);
 const point=(p,t)=>{const u=1-t;return [u*u*p[0]+2*u*t*p[2]+t*t*p[4],u*u*p[1]+2*u*t*p[3]+t*t*p[5]];};
 function draw(){clear();if(level<.004)return;g.save();g.scale(canvas.width/width,canvas.height/height);g.beginPath();polygon.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.clip();g.lineCap='round';
  const t=reducedMotion()?1.4:phase;
  activePaths.forEach((p,i)=>{const width=p[6],amount=level*(.88+.12*Math.sin(t*1.6+i));const reach=Math.min(1,.16+t*.82);
   // Irregular, tapering sheets follow the floor instead of uniform painted lines.
   function edge(f,side,scale){const q=point(p,f),spread=width*scale*(.35+.65*Math.sin(Math.PI*f))*(.85+.15*Math.sin(f*19+i*2+side));return [q[0]+side*spread*.20,q[1]+side*spread*.52];}
   for(const [scale,color,alpha] of [[1,'48,53,48',.20],[.72,'170,193,187',.17],[.34,'219,226,208',.12]]){
    g.fillStyle='rgba('+color+','+(alpha*amount)+')';g.beginPath();for(let j=0;j<=28;j++){const q=edge(j/28*reach,1,scale);j?g.lineTo(...q):g.moveTo(...q);}for(let j=28;j>=0;j--)g.lineTo(...edge(j/28*reach,-1,scale));g.closePath();g.fill();
   }
   for(let j=0;j<24;j++){const f=(t*(.38+(j%4)*.045)+j*.137+i*.19)%1;if(f>reach)continue;const q=point(p,f),r=point(p,Math.min(1,f+.025+.032*Math.sin(j*2.1)**2)),offset=Math.sin(j*4.1+i)*width*.38*Math.sin(Math.PI*f),fade=Math.sin(Math.PI*f);
    g.lineWidth=.65+(j%4)*.28;g.strokeStyle='rgba(229,241,229,'+(amount*fade*(.20+(j%4)*.08))+')';g.beginPath();g.moveTo(q[0]+offset*.25,q[1]+offset);g.quadraticCurveTo((q[0]+r[0])/2+offset*.25,(q[1]+r[1])/2+offset+Math.sin(t*5+j)*1.4,r[0]+offset*.25,r[1]+offset);g.stroke();}
   const q=point(p,Math.min(.16,reach));for(let j=0;j<3;j++){const f=(t*1.5+j/3+i*.21)%1;g.lineWidth=.8;g.strokeStyle='rgba(232,243,231,'+(amount*(1-f)*.3)+')';g.beginPath();g.ellipse(q[0],q[1],Math.max(1,f*width*.33),Math.max(.5,f*width*.10),0,0,Math.PI*2);g.stroke();}
  });
  g.restore();
 }
 function step(now){frame=null;const dt=last===null?1/60:clamp((now-last)/1000,0,.06);last=now;phase+=dt;level+=(target-level)*Math.min(1,dt*(target?3.8:5));if(!target&&level<.004)level=0;draw();if(target||level)schedule();else{last=null;canvas.hidden=true;}}
 function schedule(){if(frame===null)frame=requestFrame(step);}
 function start(nextPaths=paths){if(!Array.isArray(nextPaths)||!nextPaths.length)return false;activePaths=nextPaths;phase=0;target=1;canvas.hidden=false;if(reducedMotion()){level=1;phase=2;draw();}else schedule();}
 function stop({immediate=false}={}){target=0;if(immediate||reducedMotion()){if(frame!==null)cancelFrame(frame);frame=null;last=null;phase=0;level=0;clear();canvas.hidden=true;}else if(level>0)schedule();else{clear();canvas.hidden=true;}}
 return Object.freeze({start,stop,snapshot:()=>({target,level,active:!!(target||level)})});
}
root.DungeonWaterFlowV1=Object.freeze({version:'1.2.0',create,createRunoff});
})(typeof window!=='undefined'?window:globalThis);
/* Washroom condensation: lightweight presentation only; no saved state or game time mutation. */
(function(root){'use strict';
 const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
 const temperatureFactor=t=>clamp(1.08+(18-(Number.isFinite(t)?t:18))*.023,.65,1.45);
 function targets({player=-1,npc=0,residual=0,style=0,temperature=18}={}){
  const levels=[0,0,0],occupied=new Set();
  if(Number.isInteger(player)&&player>=0&&player<3){levels[player]=1;occupied.add(player);}
  const start=((Math.floor(Number(style)||0)%3)+3)%3;
  for(let i=0,left=clamp(Math.floor(Number(npc)||0),0,3);i<3&&left>0;i++){const k=(start+i)%3;if(occupied.has(k))continue;levels[k]=.83;left--;}
  if(!npc&&residual>0)levels[start]=Math.max(levels[start],clamp(residual)*.52);
  return levels.map(x=>clamp(x*temperatureFactor(temperature),0,1.35));
 }
 function advance(value,target,dt){return target+(value-target)*Math.exp(-Math.max(0,dt)/(target>value?1.7:6.5));}
 function create({canvas,stalls,visible,reduced}){
  const ctx=canvas.getContext('2d'),levels=[0,0,0];let settings={player:-1,npc:0,residual:0,style:0,temperature:18},frame=null,last=null,drawn=0;
  const sprite=canvas.ownerDocument.createElement('canvas');sprite.width=96;sprite.height=96;const s=sprite.getContext('2d');
  if(s){const g=s.createRadialGradient(48,48,0,48,48,47);g.addColorStop(0,'rgba(242,239,226,.82)');g.addColorStop(.35,'rgba(240,237,225,.49)');g.addColorStop(.72,'rgba(237,236,229,.12)');g.addColorStop(1,'rgba(237,236,229,0)');s.fillStyle=g;s.fillRect(0,0,96,96);}
  function paint(now){
   if(!ctx||!s)return;ctx.clearRect(0,0,640,360);ctx.save();ctx.scale(.5,.5);
   const motion=reduced()?0:now/1000;
   for(let i=0;i<3;i++){
    const amount=levels[i],cfg=stalls[i];if(amount<.005)continue;
    for(let j=0;j<5;j++){
     const p=(motion*.12+j/5+i*.13)%1,fade=Math.sin(Math.PI*p);
     const w=cfg.w*(.78+p*.85)+25,h=cfg.h*(.13+p*.14)+18;
     const x=cfg.x+cfg.w*.46+Math.sin(p*6.28+j*2+i)*cfg.w*.18-p*cfg.w*.12;
     const y=cfg.y+cfg.h*(.83-.72*p);
     ctx.globalAlpha=clamp(amount*.17*fade,0,.23);ctx.drawImage(sprite,x-w/2,y-h/2,w,h);
    }
   }
   // Subtle condensation confined to the three mirror interiors, not the wall or frame.
   const total=levels.reduce((a,b)=>a+b,0),fog=clamp(total*.042,0,.095);
   if(fog>.002){for(const [x,y,w,h] of [[83,310,45,137],[145,319,32,111],[195,328,25,84]]){ctx.globalAlpha=fog;ctx.drawImage(sprite,x-w/2,y-h/2,w,h);}}
   ctx.restore();
  }
  function tick(now){frame=null;if(!visible()){canvas.hidden=true;last=null;return;}
   const dt=last===null?0:clamp((now-last)/1000,0,.3);last=now;const wanted=targets(settings);
   for(let i=0;i<3;i++)levels[i]=advance(levels[i],wanted[i],dt);
   const on=levels.some(x=>x>.006)||wanted.some(x=>x>.006);
   canvas.hidden=!on;
   if(on){if(now-drawn>=40){paint(now);drawn=now;}frame=root.requestAnimationFrame(tick);}
   else{ctx?.clearRect(0,0,640,360);last=null;}
  }
  function update(next){settings={...settings,...next};if(!visible()){suspend();return;}if(frame===null&&(levels.some(x=>x>.006)||targets(settings).some(x=>x>.006)))frame=root.requestAnimationFrame(tick);}
  function suspend(){if(frame!==null)root.cancelAnimationFrame(frame);frame=null;last=null;canvas.hidden=true;levels.fill(0);ctx?.clearRect(0,0,640,360);}
  function player(index){update({player:index});}
  return Object.freeze({update,player,suspend,status:()=>({levels:[...levels],target:targets(settings),hidden:canvas.hidden})});
 }
 root.DungeonWashroomSteamV1=Object.freeze({create,targets,advance,temperatureFactor});
})(window);
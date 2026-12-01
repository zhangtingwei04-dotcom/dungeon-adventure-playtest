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
 // DOM mist is independent of canvas paint timing and uses a dedicated scene overlay.
 function create({canvas,stalls,visible,reduced}){
  const doc=canvas.ownerDocument,layer=doc.createElement('div');
  layer.id='washroomSteamOverlay';layer.setAttribute('aria-hidden','true');
  Object.assign(layer.style,{position:'absolute',inset:'0',overflow:'hidden',pointerEvents:'none',zIndex:'7',display:'none'});
  canvas.hidden=true;canvas.parentElement.append(layer);
  const css=doc.createElement('style');css.textContent='@keyframes washroomSteamRiseV3{0%{transform:translate(2%,12%) scale(.88);opacity:.28}40%{opacity:1}100%{transform:translate(-10%,-32%) scale(1.24);opacity:.18}}@media(prefers-reduced-motion:reduce){#washroomSteamOverlay .steam-puff{animation:none!important}}';layer.append(css);
  const pct=(n,d)=>n/d*100+'%';
  const make=(parent,style)=>{const n=doc.createElement('div');Object.assign(n.style,{position:'absolute',pointerEvents:'none',...style});parent.append(n);return n;};
  const groups=stalls.map((cfg,i)=>{
   const group=make(layer,{inset:'0',opacity:'0',transition:'opacity 1.2s ease-out'});
   const plume=(x,y,w,h,background)=>make(group,{left:pct(x-w/2,1280),top:pct(y-h/2,720),width:pct(w,1280),height:pct(h,720),background});
   const cx=cfg.x+cfg.w*.42;
   // A broad stationary vapor body guarantees visibility even with reduced motion.
   plume(cx,cfg.y+cfg.h*.48,cfg.w*2.0+46,cfg.h*.89,'radial-gradient(ellipse,rgba(248,244,231,.75) 0%,rgba(243,239,227,.46) 33%,rgba(232,231,224,.18) 57%,transparent 75%)');
   // Separate soft wisps rise above and drift sideways out of the curtain.
   for(let j=0;j<5;j++){
    const puff=plume(cx+(j%2?-.19:.17)*cfg.w,cfg.y+cfg.h*(.20+j*.125),cfg.w*(1.45+j*.12)+30,cfg.h*.32+26,'radial-gradient(ellipse,rgba(251,248,239,.79) 0%,rgba(241,238,228,.43) 36%,rgba(235,234,225,.10) 61%,transparent 76%)');
    puff.className='steam-puff';puff.style.animation='washroomSteamRiseV3 '+(5.5+j*.7)+'s ease-in-out '+(-j*1.35-i*.6)+'s infinite';
   }
   return group;
  });
  // Room-wide suspended vapor: stays inside, then dissipates in world time.
  const ambient=make(layer,{inset:'0',opacity:'0',transition:'opacity 4.5s ease-out'});
  make(ambient,{inset:'0',background:'linear-gradient(180deg,rgba(239,238,228,.38),rgba(233,234,226,.24) 48%,rgba(238,238,229,.16))'});
  for(const [x,y,w,h,d,delay] of [[-10,-14,85,77,16,-4],[38,-12,76,86,20,-10],[-16,28,92,86,22,-15],[34,34,82,76,18,-7]]){
   const haze=make(ambient,{left:x+'%',top:y+'%',width:w+'%',height:h+'%',background:'radial-gradient(ellipse,rgba(248,247,238,.52),rgba(240,240,232,.28) 39%,transparent 73%)'});
   haze.className='steam-puff';haze.style.animation='washroomSteamRiseV3 '+d+'s ease-in-out '+delay+'s infinite';
  }
  const mirror=make(layer,{inset:'0',opacity:'0',transition:'opacity 2s ease'});
  for(const [x,y,w,h] of [[83,310,45,137],[145,319,32,111],[195,328,25,84]])make(mirror,{left:pct(x-w/2,1280),top:pct(y-h/2,720),width:pct(w,1280),height:pct(h,720),background:'radial-gradient(ellipse,rgba(238,236,225,.62),transparent 72%)'});
  let settings={player:-1,npc:0,residual:0,style:0,temperature:18},wanted=[0,0,0],shown=false,roomMist=0,lastMinute=null,inside=false;
  function suspend(){shown=false;layer.style.display='none';for(const g of groups){g.style.transition='none';g.style.opacity='0';}mirror.style.transition='none';mirror.style.opacity='0';ambient.style.transition='none';ambient.style.opacity='0';wanted=[0,0,0];}
  function update(next){
   settings={...settings,...next};
   const inRoom=settings.sceneId===undefined?visible():settings.sceneId==='rental-washroom';
   if(Number.isFinite(next.minute)){
    const minute=next.minute;
    if(lastMinute!==null){
     if(minute<lastMinute){roomMist=0;settings.player=-1;}
     else if(!inside)roomMist=Math.max(0,roomMist-(minute-lastMinute)*.91/30);
    }
    lastMinute=minute;
   }
   inside=inRoom;
   if(!inside)settings.player=-1;
   const values=targets(settings),total=values.reduce((a,b)=>a+b,0);
   // NPC activity may sustain vapor even when the player is absent.
   roomMist=Math.max(roomMist,clamp(total*.66,0,.91));
   if(!inside||!visible()){suspend();return;}
   const entering=!shown;
   if(entering){shown=true;layer.style.display='block';void layer.offsetWidth;}
   for(let i=0;i<3;i++){const g=groups[i],rising=values[i]>wanted[i];g.style.transition=reduced()?'none':'opacity '+(rising?'1.1s':'8s')+' ease-out';g.style.opacity=String(clamp(values[i]*.75,0,.91));}
   // A returning player sees the remaining vapor immediately.
   ambient.style.transition=entering||reduced()?'none':'opacity 4.5s ease-out';
   ambient.style.opacity=String(roomMist);
   mirror.style.transition=entering||reduced()?'none':'opacity 2s ease';
   mirror.style.opacity=String(clamp(roomMist*.48,0,.43));wanted=values;
  }
  function player(index){update({player:index});}
  return Object.freeze({update,player,suspend,status:()=>({levels:groups.map(g=>Number(g.style.opacity)),target:[...wanted],hidden:!shown,roomMist,renderer:'dom-overlay-v5-world-decay',inside,lastMinute,zIndex:layer.style.zIndex})});
 }
 root.DungeonWashroomSteamV1=Object.freeze({create,targets,advance,temperatureFactor});
})(window);
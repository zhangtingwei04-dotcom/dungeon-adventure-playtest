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
 function create({canvas,stalls,visible,reduced,legacy=()=>false,portal=null}){
  const doc=canvas.ownerDocument,layer=doc.createElement('div');
  layer.id='washroomSteamOverlay';layer.setAttribute('aria-hidden','true');
  Object.assign(layer.style,{position:'absolute',inset:'0',overflow:'hidden',pointerEvents:'none',zIndex:'7',display:'none'});
  canvas.hidden=true;const mainParent=canvas.parentElement;mainParent.append(layer);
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
  // Three glass surfaces in the actual washbasin source image, excluding the wood frames.
  const mapGlass=([x,y])=>{const u=x*261.6333333333333/334;return [u>65?65+(u-65)*1.061027292761485:u,100+y*609.1666666666666/731];};
  const glass=[[[97,153],[144,166],[144,315],[97,318]],[[184,182],[216,193],[216,314],[184,315]],[[242,201],[263,209],[263,312],[242,312]]].map(poly=>poly.map(mapGlass));
  const mirrorCtx=canvas.getContext('2d');let wipedAt=[null,null,null],mirrorLevels=[0,0,0],mirrorGoals=[0,0,0],mirrorTimer=null,mirrorTickAt=0,wipe=null;
  // A clear mirror takes about six seconds of visible shower presentation to fog fully.
  const moveMirror=(level,goal,seconds)=>level<goal?Math.min(goal,level+Math.max(0,seconds)*.84/6):Math.max(goal,level-Math.max(0,seconds)*.84/9);
  const mirrorTarget=(mist,minute,wiped)=>clamp(mist*.95,0,.84)*(wiped===null||minute===null?1:clamp((minute-wiped)/8));
  function paintMirror(){
   canvas.hidden=!viewing()||legacy()||!mirrorLevels.some(v=>v>=.015);
   if(!mirrorCtx)return;
   const g=mirrorCtx;g.clearRect(0,0,canvas.width,canvas.height);if(canvas.hidden)return;
   g.save();g.scale(canvas.width/1280,canvas.height/720);
   try{glass.forEach((poly,i)=>{
    const mirrorLevel=mirrorLevels[i];if(mirrorLevel<.015)return;
    const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
    g.save();g.beginPath();poly.forEach(([px,py],j)=>j?g.lineTo(px,py):g.moveTo(px,py));g.closePath();g.clip();
    if(wipe?.index===i){const edge=x+w*wipe.progress;g.beginPath();g.rect(edge,y,w*(1-wipe.progress),h);g.clip();}
    const fog=g.createLinearGradient(x,y,x+w,y+h);
    fog.addColorStop(0,'rgba(229,236,226,'+(.83*mirrorLevel)+')');fog.addColorStop(.55,'rgba(210,221,215,'+(.60*mirrorLevel)+')');fog.addColorStop(1,'rgba(230,236,228,'+(.38*mirrorLevel)+')');
    g.fillStyle=fog;g.fillRect(x,y,w,h);
    // Stable droplets and subtle downward trails, never on the wooden frame.
    const droplets=Math.floor(16*clamp((mirrorLevel-.22)/.62));
    for(let j=0;j<droplets;j++){
     const u=((j*37+i*19)%97+1)/99,v=((j*53+i*29)%89+5)/100;
     const px=x+u*w,py=y+v*h,r=.6+(j%4)*.34;
     g.strokeStyle='rgba(88,115,112,'+(.37*mirrorLevel)+')';g.lineWidth=.65;
     g.beginPath();g.ellipse(px,py,r*.75,r*1.25,0,0,Math.PI*2);g.stroke();
     g.fillStyle='rgba(248,250,239,'+(.85*mirrorLevel)+')';g.beginPath();g.ellipse(px-.25,py-.45,r*.38,r*.65,0,0,Math.PI*2);g.fill();
     if(j%4===0){g.strokeStyle='rgba(234,242,234,'+(.32*mirrorLevel)+')';g.beginPath();g.moveTo(px,py+r);g.lineTo(px+.4,py+r+5+j%5);g.stroke();}
    }
    g.restore();
   });}finally{g.restore();}
  }
  function stopMirrorTimer(){if(mirrorTimer!==null){root.clearInterval(mirrorTimer);mirrorTimer=null;}}
  function finishWipe(ok=true){
   if(!wipe)return;
   const {index,resolve}=wipe;wipe=null;
   if(ok){wipedAt[index]=lastMinute;mirrorLevels[index]=0;mirrorGoals[index]=0;}
   resolve(ok);
  }
  const mirrorMoving=()=>!!wipe||mirrorLevels.some((v,i)=>Math.abs(v-mirrorGoals[i])>=.001);
  function syncMirror(){
   mirrorGoals=wipedAt.map(t=>mirrorTarget(roomMist,lastMinute,t));
   if(!viewing()||legacy()){finishWipe();stopMirrorTimer();paintMirror();return;}
   if(reduced()){finishWipe();mirrorLevels=[...mirrorGoals];stopMirrorTimer();paintMirror();return;}
   paintMirror();
   if(!mirrorMoving()){stopMirrorTimer();return;}
   if(mirrorTimer!==null)return;
   mirrorTickAt=root.performance.now();
   mirrorTimer=root.setInterval(()=>{
    if(!viewing()||doc.hidden){finishWipe();stopMirrorTimer();return;}
    const now=root.performance.now(),dt=Math.min(.25,(now-mirrorTickAt)/1000);mirrorTickAt=now;
    mirrorLevels=mirrorLevels.map((v,i)=>wipe?.index===i?v:moveMirror(v,mirrorGoals[i],dt));
    if(wipe){wipe.progress=clamp(wipe.progress+dt/.9);if(wipe.progress>=1)finishWipe();}
    paintMirror();if(!mirrorMoving())stopMirrorTimer();
   },50);
  }
  function wipeMirror(index){
   if(!inside||!visible()||legacy()||wipe||!Number.isInteger(index)||index<0||index>=glass.length||mirrorLevels[index]<.015)return Promise.resolve(false);
   if(reduced()){wipedAt[index]=lastMinute;mirrorLevels[index]=0;syncMirror();return Promise.resolve(true);}
   return new Promise(resolve=>{wipe={index,progress:0,resolve};syncMirror();});
  }
  let settings={player:-1,npc:0,residual:0,style:0,temperature:18},wanted=[0,0,0],shown=false,roomMist=0,lastMinute=null,inside=false;
  const portalView=()=>!!portal&&settings.sceneId==='rental-washroom-entry'&&!doc.hidden;
  const viewing=()=>inside&&visible()||portalView();
  function suspend(){finishWipe();stopMirrorTimer();shown=false;layer.style.display='none';for(const g of groups){g.style.transition='none';g.style.opacity='0';}canvas.hidden=true;ambient.style.transition='none';ambient.style.opacity='0';wanted=[0,0,0];}
  function update(next){
   const previousPlayer=settings.player,previousNpc=Number(settings.npc)||0;
   settings={...settings,...next};
   const inRoom=settings.sceneId===undefined?visible():settings.sceneId==='rental-washroom';
   if(Number.isFinite(next.minute)){
    const minute=next.minute;
    if(lastMinute!==null){
     if(minute<lastMinute){finishWipe(false);roomMist=0;settings.player=-1;wipedAt.fill(null);mirrorLevels.fill(0);mirrorGoals.fill(0);}
     else {if(!viewing()&&minute>lastMinute)mirrorLevels=mirrorLevels.map((v,i)=>moveMirror(v,mirrorGoals[i],(minute-lastMinute)*.75));if(!inside)roomMist=Math.max(0,roomMist-(minute-lastMinute)*.91/30);}
    }
    lastMinute=minute;
   }
   inside=inRoom;
   if(!inside)settings.player=-1;
   // A new shower supplies fresh vapor: release the post-wipe delay without
   // resetting the current visual levels or the other panels' existing fog.
   const freshPlayer=Number.isInteger(settings.player)&&settings.player>=0&&settings.player<3&&settings.player!==previousPlayer;
   const freshNpc=(Number(settings.npc)||0)>previousNpc;
   if(freshPlayer||freshNpc)wipedAt.fill(null);
   const values=targets(settings),total=values.reduce((a,b)=>a+b,0);
   // NPC activity may sustain vapor even when the player is absent.
   roomMist=Math.max(roomMist,clamp(total*.66,0,.91));
   if(roomMist<.015)wipedAt.fill(null);
   const parent=portalView()?portal:mainParent,relocated=layer.parentElement!==parent;
   if(relocated){parent.append(layer);shown=false;}
   if(!viewing()){mirrorGoals=wipedAt.map(t=>mirrorTarget(roomMist,lastMinute,t));mirrorLevels=mirrorLevels.map((v,i)=>Math.min(v,mirrorGoals[i]));suspend();return;}
   const entering=!shown;
   if(entering){shown=true;layer.style.display='block';void layer.offsetWidth;}
   for(let i=0;i<3;i++){const g=groups[i],rising=values[i]>wanted[i];g.style.transition=reduced()?'none':'opacity '+(rising?'1.1s':'8s')+' ease-out';g.style.opacity=String(clamp(values[i]*.75,0,.91));}
   // A returning player sees the remaining vapor immediately.
   ambient.style.transition=entering||reduced()?'none':'opacity 4.5s ease-out';
   ambient.style.opacity=String(roomMist);
   syncMirror();wanted=values;
  }
  function player(index){update({player:index});}
  function snapshot(){return lastMinute===null?null:{minute:lastMinute,inside,npc:clamp(Math.floor(Number(settings.npc)||0),0,3),roomMist,mirrorLevels:[...mirrorLevels],wipedAt:[...wipedAt]};}
  function restore(record){
   finishWipe(false);stopMirrorTimer();roomMist=record.roomMist;mirrorLevels=[...record.mirrorLevels];wipedAt=[...record.wipedAt];lastMinute=record.minute;inside=record.inside;settings={...settings,player:-1,npc:record.npc,residual:0};mirrorGoals=wipedAt.map(t=>mirrorTarget(roomMist,lastMinute,t));shown=false;wanted=[0,0,0];
  }
  return Object.freeze({update,player,suspend,wipeMirror,snapshot,restore,mirrorStatus:()=>({level:Math.max(...mirrorLevels),target:Math.max(...mirrorGoals),levels:[...mirrorLevels],targets:[...mirrorGoals],wipedAt:[...wipedAt],wiping:wipe?.index??null,panels:mirrorLevels.map((level,index)=>({index,level,available:inside&&!legacy()&&!wipe&&level>=.015})),available:inside&&!legacy()&&!wipe&&mirrorLevels.some(v=>v>=.015)}),status:()=>({levels:groups.map(g=>Number(g.style.opacity)),target:[...wanted],hidden:!shown,roomMist,renderer:'dom-overlay-v11-persistent-environment',inside,view:portalView()?'doorway':inside?'room':'away',npc:settings.npc,lastMinute,zIndex:layer.style.zIndex})});
 }
 root.DungeonWashroomSteamV1=Object.freeze({create,targets,advance,temperatureFactor});
})(window);
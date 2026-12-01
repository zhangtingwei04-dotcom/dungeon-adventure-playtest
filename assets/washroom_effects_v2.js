/* Washroom presentation adapter: no gameplay time or save mutations. */
(function(root){'use strict';
 const doc=root.document,scene=doc.getElementById('scene'),art=doc.getElementById('washroom');
 if(!scene||!art||!root.DungeonWaterFlowV1)return;
 let water=null,mode=null,token=0,active=false,bathArmed=false,washUpActive=false;
 const audio=root.DungeonWaterAudioV1?.create(),canvas=doc.createElement('canvas');
 canvas.width=1280;canvas.height=720;canvas.hidden=true;canvas.setAttribute('aria-hidden','true');
 Object.assign(canvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:'3'});
 art.after(canvas);const basinAnchor=doc.createComment('washroom-basin-home');canvas.before(basinAnchor);const entryBasinRoom=doc.getElementById('entryRoom');
 const floorCanvas=doc.createElement('canvas');floorCanvas.width=1280;floorCanvas.height=720;floorCanvas.hidden=true;floorCanvas.setAttribute('aria-hidden','true');Object.assign(floorCanvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:'3'});art.after(floorCanvas);
 const reduced=()=>root.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const visible=()=>scene.dataset.scene==='rental-washroom'&&!doc.hidden;
 const entryBasinVisible=()=>!!entryBasinRoom&&scene.dataset.scene==='rental-washroom-entry'&&!doc.hidden;
 const basinVisible=()=>visible()||entryBasinVisible();
 const portal=doc.querySelector('#entryRoom .entry-live-room'),portalVisible=()=>!!portal&&scene.dataset.scene==='rental-washroom-entry'&&!doc.hidden,viewVisible=()=>visible()||portalVisible();
 // Occupancy-based lighting is visual only: no game clock or save changes.
 const roomDarkness=doc.createElement('canvas');roomDarkness.width=1;roomDarkness.height=1;roomDarkness.hidden=true;roomDarkness.setAttribute('aria-hidden','true');
 Object.assign(roomDarkness.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:'4',opacity:'.86'});
 const darkContext=roomDarkness.getContext('2d');if(darkContext){darkContext.fillStyle='#081113';darkContext.fillRect(0,0,1,1);}
 art.after(roomDarkness);
 let playerInside=false,npcCount=0,sharedLit=false;
 function setSharedLighting(lit,instant=false,sceneId=scene.dataset.scene){
  sharedLit=!!lit;
  const show=sceneId==='rental-washroom';
  if(!show){roomDarkness.hidden=true;return;}
  const entering=roomDarkness.hidden;roomDarkness.hidden=false;
  roomDarkness.style.transition=instant||entering||reduced()?'none':'opacity .62s ease-out';
  roomDarkness.style.opacity=sharedLit?'0':'.86';
  if(instant||entering){void roomDarkness.offsetWidth;roomDarkness.style.transition=reduced()?'none':'opacity .62s ease-out';}
 }
 function syncLighting(sceneId,occupants=0){
  playerInside=sceneId==='rental-washroom'||sceneId==='rental-washroom-entry';
  npcCount=Number.isSafeInteger(occupants)&&occupants>0?occupants:0;
 }
 const stalls=[
  {x:848,y:177,w:64,h:290,rail:37,area:{source:[880,473],drain:[711,534],ripple:25,outline:[[844,469],[878,475],[912,484],[925,511],[902,544],[849,576],[784,586],[749,568],[710,538],[674,513],[657,497],[709,484],[783,480],[822,477]]},paths:[[878,466,830,485,698,530,32],[895,470,853,512,730,553,25],[859,465,811,480,682,519,19],[880,470,879,511,966,548,18]]},
  {x:942,y:123,w:90,h:383,rail:46,area:{source:[982,512],drain:[995,554],ripple:31,outline:[[942,504],[977,507],[1017,515],[1053,535],[1063,566],[1033,601],[982,623],[909,638],[844,625],[808,604],[769,579],[746,555],[783,536],[841,529],[891,510]]},paths:[[976,505,976,530,995,554,40],[1004,508,1039,541,1010,555,30],[951,502,889,532,750,568,24],[984,511,920,566,806,610,24]]},
  {x:1073,y:44,w:165,h:519,rail:62,area:{source:[1160,570],drain:[995,554],ripple:42,outline:[[1073,548],[1120,557],[1183,570],[1232,581],[1257,608],[1273,658],[1250,697],[1192,711],[1111,716],[1030,706],[956,687],[905,660],[869,629],[861,602],[895,578],[947,553],[996,541],[1037,540]]},paths:[[1188,573,1120,607,996,555,49],[1152,562,1083,583,996,555,39],[1224,580,1148,624,1008,556,33],[1100,549,1060,552,995,554,23],[1202,584,1090,654,872,654,32]]}
 ];
 let selectedStall=2;
 // Residual water is a separate world-time layer; it does not keep runoff running.
 const dampCanvas=doc.createElement('canvas');dampCanvas.width=640;dampCanvas.height=360;dampCanvas.hidden=true;dampCanvas.setAttribute('aria-hidden','true');
 Object.assign(dampCanvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:'3'});floorCanvas.before(dampCanvas);
 const dampCtx=dampCanvas.getContext('2d'),lastWet=[null,null,null];
 let dampMinute=null,wetStall=-1,npcDamp=0,npcDampStyle=0,dampInside=false;
 const residualAt=(stamp,now)=>stamp===null||now===null?0:Math.max(0,1-Math.max(0,now-stamp)/35);
 function paintDamp(){
  if(!dampCtx)return;
  const amounts=lastWet.map(stamp=>residualAt(stamp,dampMinute));
  if(wetStall>=0)amounts[wetStall]=Math.max(amounts[wetStall],.8);
  amounts[npcDampStyle]=Math.max(amounts[npcDampStyle],npcDamp);
  dampCanvas.hidden=!viewVisible()||!amounts.some(v=>v>.015);
  const g=dampCtx;g.clearRect(0,0,640,360);if(dampCanvas.hidden)return;
  g.save();g.scale(.5,.5);
  try{amounts.forEach((amount,i)=>{
   if(amount<=.015)return;
   const area=stalls[i].area,[sx,sy]=area.source,[dx,dy]=area.drain;
   const cx=(sx+dx)/2,cy=(sy+dy)/2;
   g.save();g.beginPath();area.outline.forEach(([x,y],j)=>j?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.clip();
   g.fillStyle='rgba(34,48,45,'+(.25*amount)+')';g.fill();
   g.translate(cx,cy);g.scale(Math.max(40,Math.abs(sx-dx)*.65+area.ripple),Math.max(16,Math.abs(sy-dy)*.55+area.ripple*.65));
   const sheen=g.createRadialGradient(-.18,-.16,0,0,0,1);
   sheen.addColorStop(0,'rgba(194,211,199,'+(.28*amount)+')');sheen.addColorStop(.5,'rgba(134,169,159,'+(.15*amount)+')');sheen.addColorStop(1,'rgba(134,169,159,0)');
   g.fillStyle=sheen;g.fillRect(-1.5,-1.5,3,3);g.restore();
  });}finally{g.restore();}
 }
 function syncDamp(sceneId,minute,mist){
  if(Number.isFinite(minute)){
   if(dampMinute!==null&&minute<dampMinute){lastWet.fill(null);wetStall=-1;}
   dampMinute=minute;
  }
  dampInside=sceneId==='rental-washroom';
  if(wetStall>=0){lastWet[wetStall]=dampMinute;if(!dampInside)wetStall=-1;}
  npcDamp=Math.max(0,Math.min(1,Number(mist.floorWet)||0));
  npcDampStyle=((Math.floor(Number(mist.style)||0)%3)+3)%3;
  paintDamp();
 }
 function beginDamp(i){wetStall=i;lastWet[i]=dampMinute;paintDamp();}
 function endDamp(){if(wetStall>=0){lastWet[wetStall]=dampMinute;wetStall=-1;paintDamp();}}

 const steamCanvas=doc.createElement('canvas');steamCanvas.width=640;steamCanvas.height=360;steamCanvas.hidden=true;steamCanvas.setAttribute('aria-hidden','true');Object.assign(steamCanvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:'3'});roomDarkness.before(steamCanvas);
 const dampAnchor=doc.createComment('washroom-damp-home'),mirrorAnchor=doc.createComment('washroom-mirror-home');dampCanvas.before(dampAnchor);steamCanvas.before(mirrorAnchor);
 function placeSharedLayers(){for(const [node,anchor] of [[dampCanvas,dampAnchor],[steamCanvas,mirrorAnchor]]){if(portalVisible()){if(node.parentElement!==portal)portal.append(node);}else if(node.parentElement!==anchor.parentElement)anchor.after(node);}}
 const steam=root.DungeonWashroomSteamV1?.create({canvas:steamCanvas,stalls,visible,reduced,legacy:()=>!art.src.includes('art-trial-v1.svg'),portal});
 const floorRunoff=root.DungeonWaterFlowV1.createRunoff?.({canvas:floorCanvas,reducedMotion:reduced,
  polygon:[[622,478],[800,477],[846,469],[921,492],[941,501],[1048,530],[1073,542],[1251,585],[1280,608],[1280,720],[951,720],[622,478]],
  paths:stalls[2].paths});
 // NPC channels are independent of player wash actions and never advance the clock.
 const npcBathAudio=root.DungeonWaterAudioV1?.create({volume:.16,enabled:false}),npcBasinAudio=root.DungeonWaterAudioV1?.create({volume:.12,enabled:false});
 const npcBasinCanvas=doc.createElement('canvas'),npcFloorCanvas=doc.createElement('canvas');
 for(const node of [npcBasinCanvas,npcFloorCanvas]){node.width=640;node.height=360;node.hidden=true;node.setAttribute('aria-hidden','true');Object.assign(node.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:'3'});}
 entryBasinRoom?.append(npcBasinCanvas);floorCanvas.before(npcFloorCanvas);
 const npcFloorAnchor=doc.createComment('npc-floor-home');npcFloorCanvas.before(npcFloorAnchor);
 const basinEmitters=kind=>{
  if(kind==='entry')return [{id:'near',x:1113,y:386,endX:1113,endY:421,width:3,rippleX:12,rippleY:3.2}];
  if(kind==='prototype')return [{id:'near',x:580,y:354.67,endX:580,endY:397.33,width:3,rippleX:9,rippleY:3}];
  const mapX=x=>{const u=x*261.6333333333333/334;return u>65?65+(u-65)*1.061027292761485:u;};
  return [[159,396,416,3.5],[230,382,402,3],[280,370,389,2.6]].map(([x,y,end,w],i)=>({id:'basin-'+(i+1),x:mapX(x),y:100+y*609.1666666666666/731,endX:mapX(x),endY:100+end*609.1666666666666/731,width:w,rippleX:10-i*1.5,rippleY:3-i*.4}));
 };
 let playerBasin=1,npcBasinMode='entry',npcBasinFlow=root.DungeonWaterFlowV1.create({canvas:npcBasinCanvas,width:1280,height:720,emitters:[{id:'near',x:1113,y:386,endX:1113,endY:421,width:3,rippleX:12,rippleY:3.2}],reducedMotion:reduced});
 const npcRunoff=root.DungeonWaterFlowV1.createRunoff?.({canvas:npcFloorCanvas,reducedMotion:reduced,polygon:[[622,478],[800,477],[846,469],[921,492],[941,501],[1048,530],[1073,542],[1251,585],[1280,608],[1280,720],[951,720],[622,478]],paths:stalls[2].paths});
 let npcState={sceneId:null,sound:false,activity:'idle',entryWater:false,innerWater:false,slots:[],visitId:null},npcRunoffIndex=-1,npcTap=false,npcAudioUnlocked=false,npcUnlockPromise=null;
 function refreshNpc(){
  const here=basinVisible(),front=entryBasinVisible(),allowed=here&&!doc.hidden;
  const slots=npcState.slots,slot=slots[0]??-1,targetMode=front?'entry':art.src.includes('art-trial-v1.svg')?'trial':'prototype';
  if(allowed&&targetMode!==npcBasinMode){npcBasinFlow.destroy();npcTap=false;npcBasinCanvas.hidden=true;npcBasinMode=targetMode;if(front)entryBasinRoom.append(npcBasinCanvas);else basinAnchor.after(npcBasinCanvas);npcBasinFlow=root.DungeonWaterFlowV1.create({canvas:npcBasinCanvas,width:1280,height:720,emitters:basinEmitters(targetMode),reducedMotion:reduced});}
  const desired=allowed?(front?(npcState.entryWater&&!(washUpActive&&mode==='entry')?['near']:[]):(npcState.innerWaterSlots||[]).filter(n=>!(washUpActive&&mode!=='entry'&&playerBasin===n)).map(n=>targetMode==='prototype'?'near':'basin-'+n)):[];
  const flow=desired.length>0,key=desired.join(',');
  if(key!==npcTap){npcTap=key;npcBasinFlow.stopAll({immediate:true});npcBasinCanvas.hidden=!flow;for(const id of desired)npcBasinFlow.set(id,1);}
  const floorParent=front&&portal?portal:npcFloorAnchor.parentElement;
  if(npcFloorCanvas.parentElement!==floorParent){if(front&&portal)portal.append(npcFloorCanvas);else npcFloorAnchor.after(npcFloorCanvas);}
  const next=allowed&&art.src.includes('art-trial-v1.svg')&&slot>=0?slot:-1;
  if(next!==npcRunoffIndex){npcRunoffIndex=next;npcRunoff?.stop({immediate:true});if(next>=0)npcRunoff?.start(stalls[next].paths,stalls[next].area);}
  const sound=allowed&&npcState.sound;
  npcBathAudio?.setEnabled(sound);npcBasinAudio?.setEnabled(sound);
  npcBathAudio?.setProfile('bath');npcBasinAudio?.setProfile('basin');
  npcBathAudio?.setVolume(front?.085:.16);npcBasinAudio?.setVolume(front?.12:.055);
  npcBathAudio?.setCount(sound?slots.length:0);npcBasinAudio?.setCount(sound&&flow?1:0);
  if(sound&&npcAudioUnlocked&&(slots.length||flow))void unlockNpcAudio();
 }
 function unlockNpcAudio(){if(!npcState.sound||!basinVisible()||doc.hidden)return Promise.resolve(false);npcAudioUnlocked=true;if(npcUnlockPromise)return npcUnlockPromise;npcUnlockPromise=Promise.all([npcBathAudio?.unlock(),npcBasinAudio?.unlock()]).then(v=>v.some(Boolean)).finally(()=>{npcUnlockPromise=null;});return npcUnlockPromise;}
 function syncNpc(sceneId,sound,mist){
  const old=npcState,slots=Array.isArray(mist.slots)?[...new Set(mist.slots.filter(i=>Number.isInteger(i)&&i>=0&&i<3))]:[];
  npcState={sceneId,sound:!!sound,activity:mist.activity||'idle',entryWater:!!mist.entryWater,innerWater:!!mist.innerWater,innerWaterSlots:Array.isArray(mist.innerWaterSlots)?mist.innerWaterSlots:[],slots,visitId:mist.visitId??null};
  refreshNpc();syncNpcCurtains(old,npcState);
  if(sound&&basinVisible()&&old.sceneId===sceneId&&old.activity!==npcState.activity&&old.visitId===npcState.visitId&&npcState.activity==='return')void root.DungeonRoomFurnitureAudioPreview?.playMovement('wood');
 }
 function stopNpc(){clearNpcCurtains();npcBathAudio?.stop();npcBasinAudio?.stop();npcBasinFlow.stopAll({immediate:true});npcBasinCanvas.hidden=true;npcTap=false;npcRunoff?.stop({immediate:true});npcRunoffIndex=-1;}
 function setup(){const next=entryBasinVisible()?'entry':art.getAttribute('src').includes('art-trial-v1.svg')?'trial':'prototype';
  if(next==='entry'){if(canvas.parentElement!==entryBasinRoom)entryBasinRoom.append(canvas);}else if(canvas.parentElement!==basinAnchor.parentElement)basinAnchor.after(canvas);
  if(water&&mode===next)return;
  water?.destroy();mode=next;
  water=root.DungeonWaterFlowV1.create({canvas,width:1280,height:720,emitters:basinEmitters(next),reducedMotion:reduced});
 }
 function stop(immediate=true){endDamp();steam?.player(-1);token++;active=false;bathArmed=false;washUpActive=false;floorRunoff?.stop({immediate:true});water?.stopAll({immediate});if(immediate){audio?.stop();canvas.hidden=true;}else{audio?.click(false);audio?.setCount(0);}}
 function start({sound=true,basin=1}={}){const source=entryBasinVisible()?entryBasinRoom.querySelector('.entry-base'):art;if(!basinVisible()||!source?.complete||!source.naturalWidth)return false;stop(true);playerBasin=[1,2,3].includes(basin)?basin:1;setup();const own=++token;active=true;canvas.hidden=false;water.set(mode==='trial'?'basin-'+playerBasin:'near',1);
  audio?.setProfile?.('basin');audio?.setEnabled(sound);if(sound&&audio){audio.setCount(1);void audio.unlock().then(ok=>{if(ok&&token===own&&active&&basinVisible())audio.click(true);});}return true;
 }

 // Water visuals follow the faucet only; brushing and rinsing use finite sounds.
 function beginWashUp(options){washUpActive=start(options);refreshNpc();return washUpActive;}
 function washUpStep(step){
  if(!washUpActive||!basinVisible()||(mode==='entry')!==entryBasinVisible())return false;
  if(step==='close'){water?.stopAll({immediate:false});audio?.click(false);audio?.setCount(0);}
  else if(step==='brush'||step==='rinse'){audio?.playHygiene?.(step);}
  else if(step==='fill'){canvas.hidden=false;water?.set(mode==='trial'?'basin-'+playerBasin:'near',1);audio?.click(true);audio?.setCount(1);}
  else return false;
  return true;
 }

 // Bath audio is independent of basin visuals; unlock during the original tap.
 function prepareBath({sound=true,stall=3}={}){stop(true);if(!visible()||!Number.isInteger(stall)||stall<1||stall>3)return false;resetStall();selectedStall=stall-1;playerCurtainOwned=true;cancelNpcCurtain(selectedStall);bathArmed=true;audio?.setProfile?.('bath');audio?.setEnabled(sound);if(sound)void audio?.unlock();return true;}
 function startBath(){if(!bathArmed||!visible())return false;steam?.player(selectedStall);beginDamp(selectedStall);const visual=art.src.includes('art-trial-v1.svg')&&floorRunoff?.start(stalls[selectedStall].paths,stalls[selectedStall].area);try{audio?.click(true);audio?.setCount(1);}catch(error){console.warn('Shower audio',error);}return !!visual;}
 function endBath(){if(!bathArmed)return;endDamp();steam?.player(-1);bathArmed=false;floorRunoff?.stop();audio?.click(false);audio?.setCount(0);}

 // The original artwork depicts closed stalls. Temporarily reveal the nearest stall
 // using its own base and curtain pixels; never alter other furnishings or save data.
 const ns='http://www.w3.org/2000/svg',xl='http://www.w3.org/1999/xlink';
 let stallSoundEnabled=false;
 const curtainAudio=root.DungeonRoomFurnitureAudioPreview;
 let stallLayer=null,stallRect=null,stallSource='',stallLoad=null,stallAnimation=null,stallResolve=null,stallEpoch=0,playerCurtainOwned=false;
 const npcCurtains=new Map();let curtainSerial=0,curtainArtSource='',curtainArtPromise=null;
 function svgNode(name,attrs,parent){const n=doc.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(parent)parent.append(n);return n;}
 function curtainArt(src){
  if(curtainArtSource===src&&curtainArtPromise)return curtainArtPromise;
  curtainArtSource=src;
  curtainArtPromise=root.fetch(src,{credentials:'same-origin'}).then(async response=>{
   if(!response.ok)throw Error('Curtain artwork unavailable');
   const parsed=new DOMParser().parseFromString(await response.text(),'image/svg+xml');
   const read=id=>{const n=parsed.getElementById(id),href=n?.getAttributeNS(xl,'href')||n?.getAttribute('href');if(!href?.startsWith('data:image/webp;base64,'))throw Error('Curtain source missing');return href;};
   return {base:read('base'),cloth:stalls.map((_,i)=>read('curtain-'+(i+1)))};
  }).catch(error=>{if(curtainArtSource===src)curtainArtPromise=null;throw error;});
  return curtainArtPromise;
 }
 async function makeStallLayer(src,index){
  const cfg=stalls[index],source=await curtainArt(src),base=source.base,cloth=source.cloth[index];
  const preload=src=>new Promise((resolve,reject)=>{const im=new Image();im.onload=resolve;im.onerror=reject;im.src=src;});
  await Promise.all([preload(base),preload(cloth)]);
  const svg=svgNode('svg',{viewBox:[cfg.x,cfg.y,cfg.w,cfg.h].join(' '),preserveAspectRatio:'none','aria-hidden':'true'},null);
  Object.assign(svg.style,{position:'absolute',left:cfg.x/1280*100+'%',top:cfg.y/720*100+'%',width:cfg.w/1280*100+'%',height:cfg.h/720*100+'%',pointerEvents:'none',zIndex:'2',display:'none',overflow:'hidden'});
  const suffix='washroom-stall-'+(++curtainSerial),railId=suffix+'-rail',fabricId=suffix+'-fabric';
  const defs=svgNode('defs',{},svg),rail=svgNode('clipPath',{id:railId},defs),fabric=svgNode('clipPath',{id:fabricId},defs);
  svgNode('path',{d:'M'+cfg.x+' '+cfg.y+'H'+(cfg.x+cfg.w)+'V'+(cfg.y+Math.max(8,cfg.w*.1))+'L'+cfg.x+' '+(cfg.y+cfg.rail+Math.max(8,cfg.w*.1))+'Z'},rail);
  const rect=svgNode('rect',{x:cfg.x,y:cfg.y,width:cfg.w,height:cfg.h},fabric);
  function put(href,x,y,w,h,clip){const n=svgNode('image',{x,y,width:w,height:h,preserveAspectRatio:'none'},svg);n.setAttributeNS(xl,'xlink:href',href);if(clip)n.setAttribute('clip-path','url(#'+clip+')');}
  put(base,0,0,1280,720);put(cloth,cfg.x,cfg.y,cfg.w,cfg.h,fabricId);put(cloth,cfg.x,cfg.y,cfg.w,cfg.h,railId);
  return {svg,rect,cfg};
 }
 function curtainDuration(open){return reduced()?0:open?1000:1100;}
 function curtainFrame(rect,cfg,from,to,t){const e=t*t*(3-2*t),x=from+(to-from)*e;rect.setAttribute('x',String(x));rect.setAttribute('width',String(cfg.x+cfg.w-x));}
 function prepareStall(){
  const src=art.src,index=selectedStall,key=src+'#stall'+index;if(!src.includes('art-trial-v1.svg'))return Promise.resolve(false);
  if(stallSource===key&&stallLoad)return stallLoad;
  stallLayer?.remove();stallLayer=null;stallRect=null;stallSource=key;
  stallLoad=makeStallLayer(src,index).then(({svg,rect})=>{
   if(stallSource!==key||art.src!==src||selectedStall!==index)return false;
   art.after(svg);stallLayer=svg;stallRect=rect;return true;
  }).catch(()=>false);return stallLoad;
 }
 // Each NPC has an isolated presentation layer. No player controller or game
 // clock is mutated. Closed is always the resting state, even when occupied.
 function cancelNpcCurtain(index){
  const job=npcCurtains.get(index);if(!job)return;
  job.cancelled=true;if(job.frame!==null)root.cancelAnimationFrame(job.frame);
  if(job.resolve){job.resolve(false);job.resolve=null;}
  job.svg?.remove();npcCurtains.delete(index);
 }
 function clearNpcCurtains(){for(const index of [...npcCurtains.keys()])cancelNpcCurtain(index);}
 function npcCurtainAllowed(index){return visible()&&art.src.includes('art-trial-v1.svg')&&!(playerCurtainOwned&&selectedStall===index);}
 async function animateNpcCurtain(index){
  if(!npcCurtainAllowed(index)||reduced())return;
  cancelNpcCurtain(index);const job={cancelled:false,frame:null,resolve:null,svg:null};npcCurtains.set(index,job);
  const src=art.src,valid=()=>!job.cancelled&&npcCurtains.get(index)===job&&npcCurtainAllowed(index)&&art.src===src;
  try{
   const {svg,rect,cfg}=await makeStallLayer(src,index);if(!valid())return;
   job.svg=svg;art.after(svg);svg.style.display='block';
   const move=open=>new Promise(resolve=>{
    if(!valid()){resolve(false);return;}
    const from=Number(rect.getAttribute('x')),to=open?cfg.x+cfg.w*.8:cfg.x,duration=curtainDuration(open),begin=root.performance.now();
    if(npcState.sound&&!playerCurtainOwned&&!stallAnimation&&npcCurtains.size===1)void curtainAudio?.playStallCurtain(open);
    job.resolve=resolve;
    function frame(now){
     if(!valid()){job.frame=null;job.resolve=null;resolve(false);return;}
     const t=duration?Math.min(1,(now-begin)/duration):1;curtainFrame(rect,cfg,from,to,t);
     if(t<1)job.frame=root.requestAnimationFrame(frame);else{job.frame=null;job.resolve=null;resolve(true);}
    }frame(begin);
   });
   if(await move(true)&&valid())await move(false);
  }catch(error){console.warn('NPC curtain presentation',error);}
  finally{if(npcCurtains.get(index)===job)cancelNpcCurtain(index);}
 }
 function syncNpcCurtains(old,next){
  if(!visible()||old.sceneId!==next.sceneId){clearNpcCurtains();return;}
  const changed=[...new Set([...old.slots,...next.slots])].filter(i=>old.slots.includes(i)!==next.slots.includes(i));
  for(const i of changed)void animateNpcCurtain(i);
 }
 function resetStall(){playerCurtainOwned=false;stallEpoch++;curtainAudio?.stopStallCurtain();if(stallResolve){stallResolve(false);stallResolve=null;}if(stallAnimation!==null){root.cancelAnimationFrame(stallAnimation);stallAnimation=null;}if(stallLayer)stallLayer.style.display='none';}
 function slideStall(open){
  if(!visible()||!stallLayer||!stallRect)return Promise.resolve(false);
  const cfg=stalls[selectedStall],own=stallEpoch,from=Number(stallRect.getAttribute('x')),to=open?cfg.x+cfg.w*.8:cfg.x,duration=curtainDuration(open);
  stallLayer.style.display='block';
  if(duration&&stallSoundEnabled&&Math.abs(to-from)>1)void curtainAudio?.playStallCurtain(open);
  return new Promise(resolve=>{stallResolve=resolve;const begin=root.performance.now();function frame(now){
   if(own!==stallEpoch||!visible()){curtainAudio?.stopStallCurtain();stallAnimation=null;stallResolve=null;resolve(false);return;}
   const t=duration?Math.min(1,(now-begin)/duration):1;curtainFrame(stallRect,cfg,from,to,t);
   if(t<1){stallAnimation=root.requestAnimationFrame(frame);}else{stallAnimation=null;stallResolve=null;resolve(true);}
  }frame(begin);});
 }
 async function stallStep(open){
  const own=stallEpoch;if(!visible()||!await prepareStall()||own!==stallEpoch||!visible())return false;
  if(stallLayer.style.display==='none'){const cfg=stalls[selectedStall];stallRect.setAttribute('x',String(cfg.x));stallRect.setAttribute('width',String(cfg.w));}
  return slideStall(open);
 }
 art.addEventListener('load',()=>{clearNpcCurtains();resetStall();if(visible())void prepareStall();});
 // Towel visibility is derived from saved daily stock, not random time slots.
 let stockTowel=true,npcBenchTowel=null;
 function towelPresent(){return npcBenchTowel===null?stockTowel&&!bathSupplies:npcBenchTowel;}

 let towelArt=null,towelUrl=null,towelSource='',towelLoad=null,wantsTowel=true;const entryInside=doc.querySelector('#entryRoom .entry-inside'),entryInsideBase=entryInside?.getAttribute('src');
 function syncEntryTowel(){if(!entryInside||!entryInsideBase)return;const src=!wantsTowel&&towelArt?.complete&&towelArt.naturalWidth?towelUrl:art.getAttribute('src')||entryInsideBase;if(entryInside.getAttribute('src')!==src)entryInside.src=src;}
 function clearTowelArt(){if(entryInside&&entryInsideBase)entryInside.src=entryInsideBase;if(towelUrl)URL.revokeObjectURL(towelUrl);towelUrl=null;towelArt?.remove();towelArt=null;towelLoad=null;towelSource='';}
 function syncTowel(){
  wantsTowel=towelPresent();
  syncEntryTowel();if(!['rental-washroom','rental-washroom-entry'].includes(scene.dataset.scene)||!art.src.includes('art-trial-v1.svg')){if(towelArt)towelArt.hidden=true;return;}
  if(towelSource!==art.src){clearTowelArt();towelSource=art.src;}
  if(towelArt){towelArt.hidden=!visible()||wantsTowel||!towelArt.complete||!towelArt.naturalWidth;syncEntryTowel();return;}
  if(towelLoad)return;
  const src=towelSource;
  towelLoad=root.fetch(src,{credentials:'same-origin'}).then(async r=>{
   if(!r.ok)throw Error('Bench artwork unavailable');const parsed=new DOMParser().parseFromString(await r.text(),'image/svg+xml');
   const yes=parsed.getElementById('bench-with-towel'),no=parsed.getElementById('bench-no-towel');if(!yes||!no)throw Error('Bench variants unavailable');
   yes.setAttribute('display','none');no.removeAttribute('display');
   if(towelSource!==src||art.src!==src)return;
   const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(parsed)],{type:'image/svg+xml'}));
   const img=doc.createElement('img');img.alt='';img.setAttribute('aria-hidden','true');img.hidden=true;Object.assign(img.style,{position:'absolute',inset:'0',width:'100%',height:'100%',objectFit:'fill',pointerEvents:'none',zIndex:'1'});
   img.addEventListener('load',()=>{if(towelArt===img){img.hidden=wantsTowel||!visible();syncEntryTowel();}},{once:true});
   img.addEventListener('error',()=>{if(towelArt===img)clearTowelArt();},{once:true});
   towelArt=img;towelUrl=url;art.after(img);img.src=url;
  }).catch(()=>{if(towelSource===src)towelLoad=null;});
 }
 function towelThumbnail(){return towelArt&&!towelArt.hidden&&towelArt.complete&&towelArt.naturalWidth?towelArt:null;}
 // Temporary visual checkout of one towel and soap; no inventory or save mutations.
 let suppliesArt=null,suppliesUrl=null,suppliesSource='',suppliesLoad=null,bathSupplies=false,stockBottle=true,stockSoap=true,suppliesTemplate=null,suppliesKey='';
 function clearSuppliesArt(){if(suppliesUrl)URL.revokeObjectURL(suppliesUrl);suppliesArt?.remove();suppliesArt=null;suppliesUrl=null;suppliesSource='';suppliesLoad=null;suppliesTemplate=null;suppliesKey='';}
 function paintSupplies(){
  if(!suppliesTemplate||!viewVisible()) {if(suppliesArt)suppliesArt.hidden=true;return;}
  const hidden=[...(!stockTowel||bathSupplies?['player-towel']:[]),...(!stockBottle||bathSupplies?['player-bottle']:[]),...(!stockSoap||bathSupplies?['player-soap']:[])];
  const key=hidden.join(',');
  if(!key){if(suppliesArt)suppliesArt.hidden=true;suppliesKey='';return;}
  if(suppliesKey===key&&suppliesArt){if(portalVisible()){if(suppliesArt.parentElement!==portal)portal.append(suppliesArt);}else if(suppliesArt.parentElement!==art.parentElement)art.after(suppliesArt);suppliesArt.hidden=!suppliesArt.complete||!suppliesArt.naturalWidth;return;}
  const overlay=doc.createElementNS(ns,'svg');overlay.setAttribute('xmlns',ns);overlay.setAttribute('xmlns:xlink',xl);overlay.setAttribute('viewBox','0 0 1280 720');overlay.setAttribute('width','1280');overlay.setAttribute('height','720');
  const copy=doc.importNode(suppliesTemplate,true);for(const id of hidden)copy.querySelector('[data-cabinet-item="'+id+'"]')?.setAttribute('display','none');overlay.append(copy);
  const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(overlay)],{type:'image/svg+xml'}));
  const img=doc.createElement('img');img.alt='';img.setAttribute('aria-hidden','true');img.hidden=true;Object.assign(img.style,{position:'absolute',inset:'0',width:'100%',height:'100%',objectFit:'fill',pointerEvents:'none',zIndex:'2'});
  const oldArt=suppliesArt,oldUrl=suppliesUrl;suppliesArt=img;suppliesUrl=url;suppliesKey=key;if(portalVisible())portal.append(img);else art.after(img);
  img.addEventListener('load',()=>{if(suppliesArt===img){img.hidden=!viewVisible()||!suppliesKey;}oldArt?.remove();if(oldUrl)URL.revokeObjectURL(oldUrl);},{once:true});
  img.addEventListener('error',()=>{if(suppliesArt===img){img.remove();URL.revokeObjectURL(url);suppliesArt=null;suppliesUrl=null;suppliesKey='';}oldArt?.remove();if(oldUrl)URL.revokeObjectURL(oldUrl);},{once:true});
  img.src=url;
 }
 function prepareSupplies(){
  if(!viewVisible()||!art.src.includes('art-trial-v1.svg'))return Promise.resolve(false);
  if(suppliesSource!==art.src){clearSuppliesArt();suppliesSource=art.src;}
  if(suppliesLoad)return suppliesLoad;
  const src=suppliesSource;
  suppliesLoad=root.fetch(src,{credentials:'same-origin'}).then(async r=>{
   if(!r.ok)throw Error('Cabinet artwork unavailable');
   const parsed=new DOMParser().parseFromString(await r.text(),'image/svg+xml'),node=parsed.getElementById('cabinet');
   if(!node||!node.querySelector('[data-cabinet-item="player-towel"]')||suppliesSource!==src||art.src!==src)return false;
   suppliesTemplate=node;paintSupplies();return true;
  }).catch(()=>{if(suppliesSource===src)suppliesLoad=null;return false;});
  return suppliesLoad;
 }
 function setBathSupplies(value){bathSupplies=!!value;paintSupplies();syncTowel();if(bathSupplies)void prepareSupplies();}
 function suppliesThumbnail(){return suppliesArt&&!suppliesArt.hidden&&suppliesArt.complete&&suppliesArt.naturalWidth?suppliesArt:null;}
 function entryBasinThumbnail(){return entryBasinVisible()&&mode==='entry'&&!canvas.hidden?canvas:entryBasinVisible()&&!npcBasinCanvas.hidden?npcBasinCanvas:null;}
 function thumbnailLayers(){return [towelThumbnail(),suppliesThumbnail(),dampCanvas,floorCanvas,npcFloorCanvas,npcBasinCanvas,canvas,steamCanvas,roomDarkness].filter(n=>n&&!n.hidden);}
 function environmentSnapshot(){const state=steam?.snapshot();if(!state)return null;return {...state,lastWet:[...lastWet]};}
 function restoreEnvironment(record,minute=0,inside=false){
  const core=root.DungeonCityCampaignSaveV1;
  if(!core)return false;
  const state=core.validEnvironment(record,minute)?record:core.emptyEnvironment(minute,inside);
  steam?.restore(state);for(let i=0;i<3;i++)lastWet[i]=state.lastWet[i];dampMinute=state.minute;wetStall=-1;return true;
 }
 function completeBathEnvironment(stall,minute){
  if(!Number.isInteger(stall)||stall<1||stall>3||!Number.isSafeInteger(minute)||minute<0)return null;
  const state=environmentSnapshot(),core=root.DungeonCityCampaignSaveV1;
  if(!core)return null;
  const record=core.bathEnvironment(state,minute,stall);
  restoreEnvironment(record,minute,true);return record;
 }
 function sync(sceneId,sound,minute=0,stock=null,npcOccupants=0,benchTowel=null,mist={}){placeSharedLayers();syncDamp(sceneId,minute,mist);steam?.update({sceneId,minute,npc:mist.bath||0,residual:mist.residual||0,style:mist.style||0,temperature:mist.temperature});npcBenchTowel=typeof benchTowel==='boolean'?benchTowel:null;syncLighting(sceneId,npcOccupants);stockTowel=stock?stock.towel>0:true;stockBottle=stock?stock.bottle>0:true;stockSoap=stock?stock.soap>0:true;syncTowel();stallSoundEnabled=!!sound;syncNpc(sceneId,sound,mist);if(!stallSoundEnabled)curtainAudio?.stopStallCurtain();if(washUpActive&&basinVisible()&&((mode==='entry')===entryBasinVisible()))return;
  if(sceneId!=='rental-washroom'||doc.hidden){setBathSupplies(false);stop(true);resetStall();if(portalVisible()){void prepareSupplies();paintSupplies();}return;}audio?.setEnabled(!!sound);void prepareStall();void prepareSupplies();paintSupplies();}
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden){stopNpc();setBathSupplies(false);stop(true);resetStall();}else refreshNpc();});root.addEventListener('pagehide',()=>{stopNpc();syncLighting(null);setSharedLighting(false,true,null);stop(true);resetStall();clearTowelArt();clearSuppliesArt();});art.addEventListener('error',()=>{clearNpcCurtains();stop(true);resetStall();});
 root.DungeonWashroomEffectsV1=Object.freeze({start,stop,unlockNpcAudio,npcStatus:()=>({...npcState,slots:[...npcState.slots]}),beginWashUp,washUpStep,prepareBath,startBath,endBath,steamStatus:()=>steam?.status(),mirrorStatus:()=>steam?.mirrorStatus(),environmentSnapshot,restoreEnvironment,completeBathEnvironment,wipeMirror:index=>{const status=steam?.mirrorStatus();if(status?.panels?.[index]?.available&&visible()&&stallSoundEnabled)void root.DungeonRoomFurnitureAudioPreview?.playLife('mirror-wipe');return steam?.wipeMirror(index);},dampStatus:()=>({player:lastWet.map(t=>residualAt(t,dampMinute)),npc:npcDamp,style:npcDampStyle,hidden:dampCanvas.hidden,minute:dampMinute}),runoffStatus:()=>({stall:selectedStall+1,hidden:floorCanvas.hidden,...floorRunoff?.snapshot()}),sync,setSharedLighting,lightingState:()=>({playerInside,npcCount,lit:sharedLit}),stallStep,resetStall,towelThumbnail,towelPresent,setBathSupplies,suppliesThumbnail,thumbnailLayers,entryBasinThumbnail,basinStatus:()=>({mode,active:washUpActive,emitters:water?.snapshot()||[]})});
})(window);
/* Washroom presentation adapter: no gameplay time or save mutations. */
(function(root){'use strict';
 const doc=root.document,scene=doc.getElementById('scene'),art=doc.getElementById('washroom');
 if(!scene||!art||!root.DungeonWaterFlowV1)return;
 let water=null,mode=null,token=0,active=false,bathArmed=false,washUpActive=false;
 const audio=root.DungeonWaterAudioV1?.create(),canvas=doc.createElement('canvas');
 canvas.width=1280;canvas.height=720;canvas.hidden=true;canvas.setAttribute('aria-hidden','true');
 Object.assign(canvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:'3'});
 art.after(canvas);
 const floorCanvas=doc.createElement('canvas');floorCanvas.width=1280;floorCanvas.height=720;floorCanvas.hidden=true;floorCanvas.setAttribute('aria-hidden','true');Object.assign(floorCanvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:'3'});art.after(floorCanvas);
 const reduced=()=>root.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const visible=()=>scene.dataset.scene==='rental-washroom'&&!doc.hidden;
 const floorRunoff=root.DungeonWaterFlowV1.createRunoff?.({canvas:floorCanvas,reducedMotion:reduced,
  polygon:[[955,535],[1048,546],[1073,565],[1238,565],[1254,590],[1280,608],[1280,720],[960,720],[797,596],[905,540]],
  paths:[[1188,573,1120,607,996,555,20],[1152,568,1083,591,996,555,13],[1224,580,1148,624,998,556,15]]});
 function setup(){const next=art.getAttribute('src').includes('art-trial-v1.svg')?'trial':'prototype';if(water&&mode===next)return;
  water?.destroy();mode=next;
  const s=5/6;
  const emitter=next==='trial'?{id:'near',x:128.18417528394644,y:100+396*s,endX:128.18417528394644,endY:100+416*s,width:3.5*s,rippleX:10*s,rippleY:3*s}:{id:'near',x:435*4/3,y:266*4/3,endX:435*4/3,endY:298*4/3,width:3,rippleX:9,rippleY:3};
  water=root.DungeonWaterFlowV1.create({canvas,width:1280,height:720,emitters:[emitter],reducedMotion:reduced});
 }
 function stop(immediate=true){token++;active=false;bathArmed=false;washUpActive=false;floorRunoff?.stop({immediate:true});water?.stopAll({immediate});if(immediate){audio?.stop();canvas.hidden=true;}else{audio?.click(false);audio?.setCount(0);}}
 function start({sound=true}={}){if(!visible()||!art.complete||!art.naturalWidth)return false;stop(true);setup();const own=++token;active=true;canvas.hidden=false;water.set('near',1);
  audio?.setProfile?.('basin');audio?.setEnabled(sound);if(sound&&audio){audio.setCount(1);void audio.unlock().then(ok=>{if(ok&&token===own&&active&&visible())audio.click(true);});}return true;
 }

 // Water visuals follow the faucet only; brushing and rinsing use finite sounds.
 function beginWashUp(options){washUpActive=start(options);return washUpActive;}
 function washUpStep(step){
  if(!washUpActive||!visible())return false;
  if(step==='close'){water?.stopAll({immediate:false});audio?.click(false);audio?.setCount(0);}
  else if(step==='brush'||step==='rinse'){audio?.playHygiene?.(step);}
  else if(step==='fill'){canvas.hidden=false;water?.set('near',1);audio?.click(true);audio?.setCount(1);}
  else return false;
  return true;
 }

 // Bath audio is independent of basin visuals; unlock during the original tap.
 function prepareBath({sound=true}={}){stop(true);if(!visible())return false;bathArmed=true;audio?.setProfile?.('bath');audio?.setEnabled(sound);if(sound)void audio?.unlock();return true;}
 function startBath(){if(!bathArmed||!visible())return false;if(art.src.includes('art-trial-v1.svg'))floorRunoff?.start();audio?.click(true);audio?.setCount(1);return true;}
 function endBath(){if(!bathArmed)return;bathArmed=false;floorRunoff?.stop();audio?.click(false);audio?.setCount(0);}

 // The original artwork depicts closed stalls. Temporarily reveal the nearest stall
 // using its own base and curtain pixels; never alter other furnishings or save data.
 const ns='http://www.w3.org/2000/svg',xl='http://www.w3.org/1999/xlink';
 let stallSoundEnabled=false;
 const curtainAudio=root.DungeonRoomFurnitureAudioPreview;
 let stallLayer=null,stallRect=null,stallSource='',stallLoad=null,stallAnimation=null,stallResolve=null,stallEpoch=0;
 function svgNode(name,attrs,parent){const n=doc.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(parent)parent.append(n);return n;}
 function prepareStall(){
  const src=art.src;if(!src.includes('art-trial-v1.svg'))return Promise.resolve(false);
  if(stallSource===src&&stallLoad)return stallLoad;
  stallLayer?.remove();stallLayer=null;stallRect=null;stallSource=src;
  stallLoad=root.fetch(src,{credentials:'same-origin'}).then(async response=>{
   if(!response.ok)throw Error('Curtain artwork unavailable');
   const parsed=new DOMParser().parseFromString(await response.text(),'image/svg+xml');
   const read=id=>{const n=parsed.getElementById(id),href=n?.getAttributeNS(xl,'href')||n?.getAttribute('href');if(!href?.startsWith('data:image/webp;base64,'))throw Error('Curtain source missing');return href;};
   const base=read('base'),cloth=read('curtain-3');
   const preload=src=>new Promise((resolve,reject)=>{const im=new Image();im.onload=resolve;im.onerror=reject;im.src=src;});
   await Promise.all([preload(base),preload(cloth)]);
   if(stallSource!==src||art.src!==src)return false;
   const svg=svgNode('svg',{viewBox:'1073 44 165 519',preserveAspectRatio:'none','aria-hidden':'true'},null);
   Object.assign(svg.style,{position:'absolute',left:'83.828125%',top:'6.111111%',width:'12.890625%',height:'72.083333%',pointerEvents:'none',zIndex:'2',display:'none',overflow:'hidden'});
   const defs=svgNode('defs',{},svg),rail=svgNode('clipPath',{id:'washroom-stall-rail-v1'},defs),fabric=svgNode('clipPath',{id:'washroom-stall-fabric-v1'},defs);
   svgNode('path',{d:'M1073 44H1238V61L1073 132Z'},rail);
   stallRect=svgNode('rect',{x:1073,y:44,width:165,height:519},fabric);
   function put(href,x,y,w,h,clip){const n=svgNode('image',{x,y,width:w,height:h,preserveAspectRatio:'none'},svg);n.setAttributeNS(xl,'xlink:href',href);if(clip)n.setAttribute('clip-path','url(#'+clip+')');}
   put(base,0,0,1280,720);put(cloth,1073,44,165,519,'washroom-stall-fabric-v1');put(cloth,1073,44,165,519,'washroom-stall-rail-v1');
   art.after(svg);stallLayer=svg;return true;
  }).catch(()=>false);return stallLoad;
 }
 function resetStall(){stallEpoch++;curtainAudio?.stopStallCurtain();if(stallResolve){stallResolve(false);stallResolve=null;}if(stallAnimation!==null){root.cancelAnimationFrame(stallAnimation);stallAnimation=null;}if(stallLayer)stallLayer.style.display='none';}
 function slideStall(open){
  if(!visible()||!stallLayer||!stallRect)return Promise.resolve(false);
  const own=stallEpoch,from=Number(stallRect.getAttribute('x')),to=open?1205:1073,duration=reduced()?0:(open?1000:1100);
  stallLayer.style.display='block';
  if(duration&&stallSoundEnabled&&Math.abs(to-from)>1)void curtainAudio?.playStallCurtain(open);
  return new Promise(resolve=>{stallResolve=resolve;const begin=root.performance.now();function frame(now){
   if(own!==stallEpoch||!visible()){curtainAudio?.stopStallCurtain();stallAnimation=null;stallResolve=null;resolve(false);return;}
   const t=duration?Math.min(1,(now-begin)/duration):1,e=t*t*(3-2*t),x=from+(to-from)*e;
   stallRect.setAttribute('x',String(x));stallRect.setAttribute('width',String(1238-x));
   if(t<1){stallAnimation=root.requestAnimationFrame(frame);}else{stallAnimation=null;stallResolve=null;resolve(true);}
  }frame(begin);});
 }
 async function stallStep(open){
  const own=stallEpoch;if(!visible()||!await prepareStall()||own!==stallEpoch||!visible())return false;
  if(stallLayer.style.display==='none'){stallRect.setAttribute('x','1073');stallRect.setAttribute('width','165');}
  return slideStall(open);
 }
 art.addEventListener('load',()=>{resetStall();if(visible())void prepareStall();});
 // Deterministic public prop schedule, not a claim that a resident is present.
 function towelPresent(minute){
  const day=Math.floor(minute/1440),slot=Math.floor((minute%1440)/180);
  return [1,2,5,6].includes((slot+day%3)%8);
 }
 let towelArt=null,towelUrl=null,towelSource='',towelLoad=null,wantsTowel=true;
 function clearTowelArt(){if(towelUrl)URL.revokeObjectURL(towelUrl);towelUrl=null;towelArt?.remove();towelArt=null;towelLoad=null;towelSource='';}
 function syncTowel(minute){
  wantsTowel=towelPresent(minute);
  if(!visible()||!art.src.includes('art-trial-v1.svg')){if(towelArt)towelArt.hidden=true;return;}
  if(towelSource!==art.src){clearTowelArt();towelSource=art.src;}
  if(towelArt){towelArt.hidden=wantsTowel||!towelArt.complete||!towelArt.naturalWidth;return;}
  if(wantsTowel||towelLoad)return;
  const src=towelSource;
  towelLoad=root.fetch(src,{credentials:'same-origin'}).then(async r=>{
   if(!r.ok)throw Error('Bench artwork unavailable');const parsed=new DOMParser().parseFromString(await r.text(),'image/svg+xml');
   const yes=parsed.getElementById('bench-with-towel'),no=parsed.getElementById('bench-no-towel');if(!yes||!no)throw Error('Bench variants unavailable');
   yes.setAttribute('display','none');no.removeAttribute('display');
   if(towelSource!==src||art.src!==src)return;
   const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(parsed)],{type:'image/svg+xml'}));
   const img=doc.createElement('img');img.alt='';img.setAttribute('aria-hidden','true');img.hidden=true;Object.assign(img.style,{position:'absolute',inset:'0',width:'100%',height:'100%',objectFit:'fill',pointerEvents:'none',zIndex:'1'});
   img.addEventListener('load',()=>{if(towelArt===img)img.hidden=wantsTowel||!visible();},{once:true});
   img.addEventListener('error',()=>{if(towelArt===img)clearTowelArt();},{once:true});
   towelArt=img;towelUrl=url;art.after(img);img.src=url;
  }).catch(()=>{if(towelSource===src)towelLoad=null;});
 }
 function towelThumbnail(){return towelArt&&!towelArt.hidden&&towelArt.complete&&towelArt.naturalWidth?towelArt:null;}
 // Temporary visual checkout of one towel and soap; no inventory or save mutations.
 let suppliesArt=null,suppliesUrl=null,suppliesSource='',suppliesLoad=null,bathSupplies=false;
 function clearSuppliesArt(){if(suppliesUrl)URL.revokeObjectURL(suppliesUrl);suppliesArt?.remove();suppliesArt=null;suppliesUrl=null;suppliesSource='';suppliesLoad=null;}
 function paintSupplies(){if(suppliesArt)suppliesArt.hidden=!bathSupplies||!visible()||!suppliesArt.complete||!suppliesArt.naturalWidth;}
 function prepareSupplies(){
  if(!visible()||!art.src.includes('art-trial-v1.svg'))return Promise.resolve(false);
  if(suppliesSource!==art.src){clearSuppliesArt();suppliesSource=art.src;}
  if(suppliesLoad)return suppliesLoad;
  const src=suppliesSource;
  suppliesLoad=root.fetch(src,{credentials:'same-origin'}).then(async r=>{
   if(!r.ok)throw Error('Cabinet artwork unavailable');
   const parsed=new DOMParser().parseFromString(await r.text(),'image/svg+xml'),node=parsed.getElementById('cabinet-bath-supplies');
   if(!node||suppliesSource!==src||art.src!==src)return false;
   const overlay=doc.createElementNS(ns,'svg');overlay.setAttribute('xmlns',ns);overlay.setAttribute('viewBox','0 0 1280 720');overlay.setAttribute('width','1280');overlay.setAttribute('height','720');
   const copy=doc.importNode(node,true);copy.removeAttribute('display');overlay.append(copy);
   const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(overlay)],{type:'image/svg+xml'}));
   const img=doc.createElement('img');img.alt='';img.setAttribute('aria-hidden','true');img.hidden=true;Object.assign(img.style,{position:'absolute',inset:'0',width:'100%',height:'100%',objectFit:'fill',pointerEvents:'none',zIndex:'2'});
   suppliesArt=img;suppliesUrl=url;art.after(img);
   return new Promise(resolve=>{img.addEventListener('load',()=>{paintSupplies();resolve(true);},{once:true});img.addEventListener('error',()=>{if(suppliesArt===img)clearSuppliesArt();resolve(false);},{once:true});img.src=url;});
  }).catch(()=>{if(suppliesSource===src)suppliesLoad=null;return false;});
  return suppliesLoad;
 }
 function setBathSupplies(value){bathSupplies=!!value;paintSupplies();if(bathSupplies)void prepareSupplies();}
 function suppliesThumbnail(){return suppliesArt&&!suppliesArt.hidden&&suppliesArt.complete&&suppliesArt.naturalWidth?suppliesArt:null;}
 function sync(sceneId,sound,minute=0){syncTowel(minute);stallSoundEnabled=!!sound;if(!stallSoundEnabled)curtainAudio?.stopStallCurtain();if(sceneId!=='rental-washroom'||doc.hidden){setBathSupplies(false);stop(true);resetStall();return;}audio?.setEnabled(!!sound);void prepareStall();void prepareSupplies();}
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden){setBathSupplies(false);stop(true);resetStall();}});root.addEventListener('pagehide',()=>{stop(true);resetStall();clearTowelArt();clearSuppliesArt();});art.addEventListener('error',()=>{stop(true);resetStall();});
 root.DungeonWashroomEffectsV1=Object.freeze({start,stop,beginWashUp,washUpStep,prepareBath,startBath,endBath,sync,stallStep,resetStall,towelThumbnail,towelPresent,setBathSupplies,suppliesThumbnail});
})(window);